"use client";

import { usePermissions } from "@/store/hooks";
import { useGetProfitSummaryQuery, useGetTransactionsQuery, useGetUsersQuery } from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Card,
  CardHeader,
  PageHeader,
  Skeleton,
  StatCard,
} from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { cn, roleStyle } from "@/lib/cn";

const ROLES = ["admin", "merchant", "partner", "agent"] as const;

export default function ReportsPage() {
  const { canReadUsers, has } = usePermissions();
  const canReadTxns = has("transactions:read");
  const { data: usersData, isLoading } = useGetUsersQuery(undefined, { skip: !canReadUsers });
  const { data: txnData } = useGetTransactionsQuery({ limit: 500 }, { skip: !canReadTxns });
  const { data: profit } = useGetProfitSummaryQuery(undefined, { skip: !canReadTxns });

  const users = usersData?.users ?? [];
  const txns = txnData?.transactions ?? [];

  const totalBalance = users.reduce((s, u) => s + u.balance, 0);
  const credited = txns.filter((t) => t.type === "credit").reduce((s, t) => s + t.amount, 0);
  const debited = txns.filter((t) => t.type === "debit").reduce((s, t) => s + t.amount, 0);

  // Balance held per role (live).
  const byRole = ROLES.map((r) => ({
    role: r,
    balance: users.filter((u) => u.role === r).reduce((s, u) => s + u.balance, 0),
    count: users.filter((u) => u.role === r).length,
  }));
  const maxBal = Math.max(1, ...byRole.map((b) => Math.abs(b.balance)));

  return (
    <>
      <PageHeader
        title="Reports"
        description="Balances held across the gateway and ledger activity, all from live data."
        icon={<Icon.Chart width={20} height={20} />}
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total balance" value={<Money amount={totalBalance} />} icon={<Icon.Card width={18} height={18} />} tone="brand" footnote="All accounts" />
        <StatCard label="Credited" value={<Money amount={credited} />} icon={<Icon.Plus width={18} height={18} />} tone="emerald" footnote={`${txns.filter((t) => t.type === "credit").length} credits`} />
        <StatCard label="Debited" value={<Money amount={debited} />} icon={<Icon.Trend width={18} height={18} />} tone="amber" footnote={`${txns.filter((t) => t.type === "debit").length} debits`} />
        <StatCard label="Net admin profit" value={<Money amount={profit?.net_admin_profit ?? 0} />} icon={<Icon.Chart width={18} height={18} />} tone="violet" footnote={`fee ৳${(profit?.total_charges ?? 0).toLocaleString()} · comm ৳${(profit?.total_commissions ?? 0).toLocaleString()}`} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader title="Balance held by role" subtitle="Live from gateway" />
          <div className="space-y-3.5 p-4">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)
            ) : (
              byRole.map((b) => {
                const s = roleStyle(b.role);
                const pct = Math.round((Math.abs(b.balance) / maxBal) * 100);
                return (
                  <div key={b.role}>
                    <div className="mb-1.5 flex items-center justify-between text-[12.5px]">
                      <span className="flex items-center gap-2 font-medium text-slate-700">
                        <span className={cn("h-2 w-2 rounded-full", s.dot)} />
                        {s.label} <span className="text-slate-400">· {b.count}</span>
                      </span>
                      <span className={cn("tnum font-medium", b.balance < 0 ? "text-rose-600" : "text-slate-700")}>
                        <Money amount={b.balance} />
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-sunken">
                      <div className={cn("h-full rounded-full transition-all duration-700", b.balance < 0 ? "bg-rose-400" : s.avatar)} style={{ width: `${Math.max(pct, b.balance ? 4 : 0)}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Accounts by role" subtitle="Live from gateway" />
          <div className="grid grid-cols-2 gap-px bg-line-soft">
            {ROLES.map((r) => {
              const s = roleStyle(r);
              const count = users.filter((u) => u.role === r).length;
              return (
                <div key={r} className="bg-white p-5">
                  <span className="flex items-center gap-2 text-[12.5px] font-medium text-slate-600">
                    <span className={cn("h-2 w-2 rounded-full", s.dot)} />
                    {s.label}
                  </span>
                  <p className="tnum mt-1.5 text-[24px] font-semibold tracking-[-0.02em] text-slate-900">
                    {isLoading ? "—" : count}
                  </p>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Admin Profit Breakdown by MFS Operator & Type */}
      {canReadTxns && (
        <Card className="mt-4">
          <CardHeader
            title="Admin profit by MFS operator & type"
            subtitle="bKash / Nagad / Rocket across P2P, P2C, P2A"
          />
          {!profit?.breakdown?.length ? (
            <p className="p-5 text-[13px] text-slate-500">
              No completed transactions with fees yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                    <th className="px-5 py-2.5">Operator</th>
                    <th className="px-4 py-2.5 text-right">Txns</th>
                    <th className="px-4 py-2.5 text-right">Volume</th>
                    <th className="px-4 py-2.5 text-right">Charges</th>
                    <th className="px-4 py-2.5 text-right">Commissions</th>
                    <th className="px-5 py-2.5 text-right">Admin Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {profit.breakdown.map((row, idx) => (
                    <tr key={`${row.provider}-${row.mfs_type}-${idx}`} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <span className="font-medium capitalize text-slate-900">{row.provider || "manual"}</span>
                        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase text-slate-600">
                          {row.mfs_type}
                        </span>
                      </td>
                      <td className="tnum px-4 py-3 text-right text-[13px] text-slate-600">{row.count}</td>
                      <td className="tnum px-4 py-3 text-right text-[13px] text-slate-700"><Money amount={row.volume} /></td>
                      <td className="tnum px-4 py-3 text-right text-[13px] text-slate-700"><Money amount={row.charges} /></td>
                      <td className="tnum px-4 py-3 text-right text-[13px] text-amber-700"><Money amount={row.commissions} /></td>
                      <td className="tnum px-5 py-3 text-right font-semibold text-emerald-700"><Money amount={row.profit} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </>
  );
}
