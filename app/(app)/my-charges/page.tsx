"use client";

import { useMemo, useState } from "react";
import { usePermissions } from "@/store/hooks";
import {
  useGetMyChargesQuery,
  useGetTransactionsQuery,
  type MFSProvider,
  type MFSType,
} from "@/store/apiSlice";
import { MFS_PROVIDER_STYLE } from "@/components/ui/MfsAccountsCard";
import { Icon } from "@/components/ui/Icons";
import { Money } from "@/components/ui/preview";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Skeleton,
  StatCard,
} from "@/components/ui/primitives";
import { cn, mfsTypeLabel, roleStyle } from "@/lib/cn";

type ProviderFilter = "" | MFSProvider;

function formatPctRange(values: number[]): string {
  if (values.length === 0) return "0%";
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) return `${min}%`;
  return `${min}% – ${max}%`;
}

export default function MyChargesPage() {
  const { user, has } = usePermissions();
  const canReadTxns = has("transactions:read");

  const { data: chargesData, isLoading } = useGetMyChargesQuery(undefined, {
    skip: !user,
  });
  const { data: txnData } = useGetTransactionsQuery(
    { limit: 200 },
    { skip: !user || !canReadTxns }
  );

  const [providerF, setProviderF] = useState<ProviderFilter>("");
  const [calcKind, setCalcKind] = useState<"deposit" | "withdrawal">("deposit");
  const [calcProvider, setCalcProvider] = useState<MFSProvider>("bkash");
  const [calcType, setCalcType] = useState<MFSType>("personal");
  const [calcAmount, setCalcAmount] = useState("1000");

  const charges = useMemo(() => chargesData?.charges ?? [], [chargesData]);
  const txns = useMemo(() => txnData?.transactions ?? [], [txnData]);

  const filteredCharges = useMemo(() => {
    if (!providerF) return charges;
    return charges.filter((c) => c.provider === providerF);
  }, [charges, providerF]);

  const { totalCommission, totalChargesPaid, completedCount } = useMemo(() => {
    let comm = 0;
    let fee = 0;
    let count = 0;
    for (const t of txns) {
      if (t.status !== "completed") continue;
      count += 1;
      comm += t.commission_amount ?? 0;
      fee += t.charge_amount ?? 0;
    }
    return { totalCommission: comm, totalChargesPaid: fee, completedCount: count };
  }, [txns]);

  const selectedRate = useMemo(() => {
    return (
      charges.find(
        (c) => c.provider === calcProvider && c.mfs_type === calcType
      ) ?? null
    );
  }, [charges, calcProvider, calcType]);

  const numericAmount = Math.max(0, Number(calcAmount) || 0);
  const chargePct = selectedRate
    ? calcKind === "deposit"
      ? selectedRate.deposit_charge_pct
      : selectedRate.withdraw_charge_pct
    : 0;
  const commPct = selectedRate
    ? calcKind === "deposit"
      ? selectedRate.deposit_commission_pct
      : selectedRate.withdraw_commission_pct
    : 0;
  const calcCharge = Math.round(numericAmount * chargePct) / 100;
  const calcComm = Math.round(numericAmount * commPct) / 100;
  const calcNet =
    calcKind === "deposit"
      ? numericAmount - calcCharge + calcComm
      : numericAmount + calcCharge - calcComm;

  if (!user) return null;
  const rs = roleStyle(user.role);

  return (
    <>
      <PageHeader
        title="My charges & rates"
        description={`Effective MFS fee and commission schedule for ${user.name} (${rs.label})${
          user.partner_name ? ` · under ${user.partner_name}` : ""
        }.`}
        icon={<Icon.Chart width={20} height={20} />}
      />

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Commission earned"
          value={<Money amount={totalCommission} />}
          icon={<Icon.Trend width={16} height={16} />}
          tone="emerald"
          footnote={`${completedCount} completed transactions`}
        />
        <StatCard
          label="Charges paid"
          value={<Money amount={totalChargesPaid} />}
          icon={<Icon.Receipt width={16} height={16} />}
          tone="amber"
          footnote="across completed entries"
        />
        <StatCard
          label="Deposit commission"
          value={formatPctRange(charges.map((c) => c.deposit_commission_pct))}
          icon={<Icon.ArrowDown width={16} height={16} className="rotate-180" />}
          tone="brand"
          footnote="across MFS channels"
        />
        <StatCard
          label="Withdraw commission"
          value={formatPctRange(charges.map((c) => c.withdraw_commission_pct))}
          icon={<Icon.ArrowDown width={16} height={16} />}
          tone="violet"
          footnote="across MFS channels"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Effective Rate Matrix */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Effective MFS rate matrix"
            subtitle="Live rates applied automatically to your deposit & withdrawal requests"
            action={
              <div className="flex items-center gap-1 rounded-lg bg-sunken p-1">
                {(
                  [
                    { value: "", label: "All" },
                    { value: "bkash", label: "bKash" },
                    { value: "nagad", label: "Nagad" },
                    { value: "rocket", label: "Rocket" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => setProviderF(t.value)}
                    className={cn(
                      "cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium transition-all",
                      providerF === t.value
                        ? "bg-white text-slate-900 shadow-card"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            }
          />

          {isLoading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : filteredCharges.length === 0 ? (
            <EmptyState
              icon={<Icon.Chart width={20} height={20} />}
              title="No rate rules configured"
              body="Default 0% rates currently apply to your account."
            />
          ) : (
            <div className="h-scroll overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                    <th className="px-4 py-2.5">Provider</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5 text-right">Dep Charge</th>
                    <th className="px-3 py-2.5 text-right">Wd Charge</th>
                    <th className="px-3 py-2.5 text-right">Dep Comm</th>
                    <th className="px-4 py-2.5 text-right">Wd Comm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {filteredCharges.map((c) => {
                    const ps = MFS_PROVIDER_STYLE[c.provider] ?? MFS_PROVIDER_STYLE.bkash;
                    return (
                      <tr key={`${c.provider}:${c.mfs_type}`} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <Badge className={ps.cls} dot={ps.dot}>
                            {ps.label}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11.5px] font-semibold text-slate-700">
                            {mfsTypeLabel(c.mfs_type)}
                          </span>
                        </td>
                        <td className="tnum px-3 py-2.5 text-right text-[13px] font-medium text-slate-800">
                          {c.deposit_charge_pct}%
                        </td>
                        <td className="tnum px-3 py-2.5 text-right text-[13px] font-medium text-slate-800">
                          {c.withdraw_charge_pct}%
                        </td>
                        <td className="tnum px-3 py-2.5 text-right text-[13px] font-semibold text-emerald-700">
                          {c.deposit_commission_pct}%
                        </td>
                        <td className="tnum px-4 py-2.5 text-right text-[13px] font-semibold text-emerald-700">
                          {c.withdraw_commission_pct}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Interactive Fee & Commission Calculator */}
        <Card>
          <CardHeader
            title="Fee & commission calculator"
            subtitle="Estimate net impact before submitting a request"
          />
          <div className="space-y-3.5 p-4">
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-sunken p-1">
              {(["deposit", "withdrawal"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setCalcKind(k)}
                  className={cn(
                    "cursor-pointer rounded-md py-1.5 text-[12.5px] font-medium capitalize transition-all",
                    calcKind === k
                      ? "bg-white text-slate-900 shadow-card"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  {k}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Provider">
                <Select
                  value={calcProvider}
                  onChange={(e) => setCalcProvider(e.target.value as MFSProvider)}
                >
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="rocket">Rocket</option>
                </Select>
              </Field>
              <Field label="Channel type">
                <Select
                  value={calcType}
                  onChange={(e) => setCalcType(e.target.value as MFSType)}
                >
                  <option value="personal">Personal</option>
                  <option value="merchant">Merchant</option>
                  <option value="agent">Agent</option>
                </Select>
              </Field>
            </div>

            <Field label="Amount (BDT)">
              <Input
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={calcAmount}
                onKeyDown={(e) => {
                  if ([".", ",", "-", "+", "e", "E"].includes(e.key)) e.preventDefault();
                }}
                onChange={(e) => setCalcAmount(e.target.value.replace(/[^\d]/g, ""))}
                placeholder="1000"
                className="font-mono"
              />
            </Field>

            <div className="space-y-2 rounded-xl border border-line bg-sunken/40 p-3.5 text-[12.5px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Gross amount</span>
                <span className="tnum font-semibold text-slate-900">
                  <Money amount={numericAmount} />
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Charge ({chargePct}%)</span>
                <span className="tnum font-medium text-amber-700">
                  −<Money amount={calcCharge} />
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Commission ({commPct}%)</span>
                <span className="tnum font-semibold text-emerald-700">
                  +<Money amount={calcComm} />
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-line pt-2">
                <span className="font-semibold text-slate-900">
                  {calcKind === "deposit" ? "Net credited" : "Net debited"}
                </span>
                <span className="tnum text-[14px] font-bold text-slate-900">
                  <Money amount={Math.max(0, calcNet)} />
                </span>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
