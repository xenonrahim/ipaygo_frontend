"use client";

import Link from "next/link";
import { usePermissions } from "@/store/hooks";
import { useGetTransactionsQuery, useGetUsersQuery } from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  Skeleton,
  StatCard,
} from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { cn, formatDate, roleStyle, timeAgo } from "@/lib/cn";

const ROLE_ORDER = ["admin", "merchant", "partner", "agent"] as const;

export default function OverviewPage() {
  const { user, canReadUsers, canCreateUsers, has } = usePermissions();
  const canReadTxns = has("transactions:read");

  const { data: usersData, isLoading: loadingUsers } = useGetUsersQuery(undefined, {
    skip: !canReadUsers,
  });
  const { data: txnData } = useGetTransactionsQuery({ limit: 200 }, { skip: !canReadTxns });

  if (!user) return null;

  const users = usersData?.users ?? [];
  const active = users.filter((u) => u.is_active);
  const partners = users.filter((u) => u.role === "partner");
  const total = users.length || 1;
  const byRole = ROLE_ORDER.map((r) => ({
    role: r,
    count: users.filter((u) => u.role === r).length,
  }));
  const recent = [...users]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 4);

  const totalBalance = users.reduce((s, u) => s + u.balance, 0);
  const negatives = users.filter((u) => u.balance < 0);

  const txns = txnData?.transactions ?? [];
  const credited = txns.filter((t) => t.type === "credit").reduce((s, t) => s + t.amount, 0);
  const debited = txns.filter((t) => t.type === "debit").reduce((s, t) => s + t.amount, 0);
  const recentTx = txns.slice(0, 6);

  const rs = roleStyle(user.role);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  /* -------- Non-privileged (merchant/agent) simple workspace -------- */
  if (!canReadUsers) {
    return (
      <>
        <PageHeader
          title={`${greeting}, ${user.name.split(" ")[0]}`}
          description="Your balance, role and the permissions granted to you."
          icon={<Icon.Grid width={20} height={20} />}
        />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Your balance
            </p>
            <p className={cn("mt-1 text-[30px] font-bold tracking-[-0.02em]", user.balance < 0 ? "text-rose-600" : "text-slate-900")}>
              <Money amount={user.balance} />
            </p>
            {user.credit_limit > 0 && (
              <p className="mt-1 text-[12.5px] text-slate-500">
                Credit limit <Money amount={user.credit_limit} /> · available{" "}
                <span className="font-medium text-emerald-700">
                  <Money amount={user.balance + user.credit_limit} />
                </span>
              </p>
            )}
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader title="Account" subtitle="Read from the gateway on sign-in" />
            <dl className="grid grid-cols-1 gap-px bg-line-soft sm:grid-cols-2">
              {[
                ["Account ID", `#${user.id}`],
                ["Role", rs.label],
                ["Email", user.email],
                ...(user.partner_name ? [["Parent partner", user.partner_name] as [string, string]] : []),
                ["Joined", formatDate(user.created_at)],
                ["Status", user.is_active ? "Active" : "Disabled"],
              ].map(([k, v]) => (
                <div key={k} className="bg-white px-5 py-3">
                  <dt className="text-[12px] text-slate-500">{k}</dt>
                  <dd className="mt-0.5 text-[13.5px] font-medium text-slate-900">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </>
    );
  }

  /* ----------------------------- Admin / staff dashboard ----------------------------- */
  return (
    <>
      <PageHeader
        title={`${greeting}, ${user.name.split(" ")[0]}`}
        description="Live snapshot of balances, accounts and ledger activity."
        icon={<Icon.Grid width={20} height={20} />}
        action={
          canCreateUsers ? (
            <Link href="/directory">
              <Button variant="primary" icon={<Icon.Plus width={16} height={16} />}>
                Create account
              </Button>
            </Link>
          ) : undefined
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total balance"
          value={loadingUsers ? "—" : <Money amount={totalBalance} />}
          icon={<Icon.Card width={18} height={18} />}
          tone="brand"
          footnote={negatives.length ? `${negatives.length} in overdraft` : "Across all accounts"}
        />
        <StatCard
          label="Credited"
          value={<Money amount={credited} />}
          icon={<Icon.Plus width={18} height={18} />}
          tone="emerald"
          footnote="Funds added"
        />
        <StatCard
          label="Debited"
          value={<Money amount={debited} />}
          icon={<Icon.Trend width={18} height={18} />}
          tone="amber"
          footnote="Funds withdrawn"
        />
        <StatCard
          label="Accounts"
          value={loadingUsers ? "—" : users.length}
          icon={<Icon.Users width={18} height={18} />}
          tone="violet"
          footnote={`${active.length} active · ${partners.length} partners`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Recent ledger */}
        <Card className="lg:col-span-3">
          <CardHeader
            title="Recent transactions"
            subtitle="Latest balance movements"
            action={
              <Link href="/transactions">
                <Button size="sm" variant="ghost">
                  View all
                  <Icon.ChevronRight width={14} height={14} />
                </Button>
              </Link>
            }
          />
          {recentTx.length === 0 ? (
            <EmptyState
              icon={<Icon.Receipt width={20} height={20} />}
              title="No transactions yet"
              body="Add or withdraw money from the Directory to get started."
            />
          ) : (
            <ul className="divide-y divide-line-soft">
              {recentTx.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-slate-50/70">
                  <span className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                    t.type === "credit" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                  )}>
                    <Icon.Plus width={14} height={14} className={t.type === "debit" ? "rotate-45" : ""} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-slate-900">{t.user_name}</p>
                    <p className="truncate text-[11.5px] text-slate-400">{t.note || "—"} · {timeAgo(t.created_at)}</p>
                  </div>
                  <span className={cn("tnum text-[13px] font-semibold", t.type === "credit" ? "text-emerald-700" : "text-amber-700")}>
                    {t.type === "credit" ? "+" : "−"}<Money amount={t.amount} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader title="Accounts by role" subtitle="Live from gateway" />
            <div className="space-y-3 p-4">
              {loadingUsers
                ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)
                : byRole.map(({ role, count }) => {
                    const s = roleStyle(role);
                    const pct = Math.round((count / total) * 100);
                    return (
                      <div key={role}>
                        <div className="mb-1 flex items-center justify-between text-[12.5px]">
                          <span className="flex items-center gap-2 font-medium text-slate-700">
                            <span className={cn("h-2 w-2 rounded-full", s.dot)} />
                            {s.label}
                          </span>
                          <span className="tnum text-slate-500">{count}</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-sunken">
                          <div className={cn("h-full rounded-full transition-all duration-700", s.avatar)} style={{ width: `${Math.max(pct, count ? 4 : 0)}%` }} />
                        </div>
                      </div>
                    );
                  })}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Recently added"
              action={
                <Link href="/directory">
                  <Button size="sm" variant="ghost">All<Icon.ChevronRight width={14} height={14} /></Button>
                </Link>
              }
            />
            {loadingUsers ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
              </div>
            ) : (
              <ul className="divide-y divide-line-soft">
                {recent.map((u) => {
                  const s = roleStyle(u.role);
                  return (
                    <li key={u.id} className="flex items-center gap-3 px-4 py-2.5">
                      <Avatar name={u.name} size="xs" color={s.avatar} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-medium text-slate-900">{u.name}</p>
                        <p className="truncate text-[11px] text-slate-500">{timeAgo(u.created_at)}</p>
                      </div>
                      <Badge className={s.badge}>{s.label}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
