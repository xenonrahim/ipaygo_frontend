"use client";

import { usePermissions } from "@/store/hooks";
import { useGetTransactionsQuery, useGetUsersQuery } from "@/store/apiSlice";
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
  const { data: usersData, isLoading } = useGetUsersQuery(undefined, { skip: !canReadUsers });
  const { data: txnData } = useGetTransactionsQuery({ limit: 500 }, { skip: !has("transactions:read") });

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
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total balance" value={<Money amount={totalBalance} />} icon={<Icon.Card width={18} height={18} />} tone="brand" footnote="All accounts" />
        <StatCard label="Credited" value={<Money amount={credited} />} icon={<Icon.Plus width={18} height={18} />} tone="emerald" footnote={`${txns.filter((t) => t.type === "credit").length} credits`} />
        <StatCard label="Debited" value={<Money amount={debited} />} icon={<Icon.Trend width={18} height={18} />} tone="amber" footnote={`${txns.filter((t) => t.type === "debit").length} debits`} />
        <StatCard label="Ledger entries" value={txns.length} icon={<Icon.Receipt width={18} height={18} />} tone="violet" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader title="Balance held by role" subtitle="Live from gateway" />
          <div className="space-y-4 p-5">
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
    </>
  );
}
