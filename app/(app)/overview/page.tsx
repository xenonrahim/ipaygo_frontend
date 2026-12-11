"use client";

import Link from "next/link";
import { useAppSelector, usePermissions } from "@/store/hooks";
import { useGetUsersQuery } from "@/store/apiSlice";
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
import { Money, StatusPill } from "@/components/ui/preview";
import { LiveToggle } from "@/components/shell/LiveEngine";
import { SAMPLE_METHODS } from "@/lib/sampleData";
import { cn, formatDate, roleStyle, timeAgo } from "@/lib/cn";

const ROLE_ORDER = ["admin", "merchant", "partner", "agent"] as const;

const WEEK = [
  { day: "Mon", value: 18500 },
  { day: "Tue", value: 24200 },
  { day: "Wed", value: 15800 },
  { day: "Thu", value: 31000 },
  { day: "Fri", value: 27600 },
  { day: "Sat", value: 12400 },
  { day: "Sun", value: 20100 },
];

const METHOD_COLOR: Record<string, string> = {
  bKash: "bg-rose-500",
  Nagad: "bg-orange-500",
  Rocket: "bg-violet-500",
  Upay: "bg-sky-500",
  Card: "bg-emerald-500",
};

export default function OverviewPage() {
  const { user, permissions, canReadUsers, canCreateUsers } = usePermissions();
  const feed = useAppSelector((s) => s.live.feed);
  const lastId = useAppSelector((s) => s.live.lastId);

  const { data: usersData, isLoading: loadingUsers } = useGetUsersQuery(undefined, {
    skip: !canReadUsers,
  });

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
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
    .slice(0, 5);

  // Payment preview aggregates (sample data).
  const settled = feed.filter((p) => p.status === "COMPLETED");
  const volume = settled.reduce((s, p) => s + p.amount, 0);
  const weekTotal = WEEK.reduce((s, w) => s + w.value, 0);
  const maxWeek = Math.max(...WEEK.map((w) => w.value));
  const successRate = Math.round((settled.length / (feed.length || 1)) * 100);
  const byMethod = SAMPLE_METHODS.map((m) => ({
    method: m,
    value: feed.filter((p) => p.method === m).reduce((s, p) => s + p.amount, 0),
  }));
  const methodTotal = byMethod.reduce((s, m) => s + m.value, 0) || 1;
  const recentTx = [...feed]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 6);

  const rs = roleStyle(user.role);
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  /* ----------------------------- Merchant / Agent simple workspace */
  if (!canReadUsers) {
    return (
      <>
        <PageHeader
          title={`${greeting}, ${user.name.split(" ")[0]}`}
          description="Your session, role and the permissions currently granted to you."
        />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader
              title={
                user.role === "merchant" ? "Merchant workspace" : "Agent workspace"
              }
              subtitle="What this session is allowed to do"
            />
            <div className="p-5">
              <p className="text-[13.5px] leading-6 text-slate-600">
                {user.role === "merchant"
                  ? "Your merchant account is connected to the gateway API. Transaction and settlement surfaces unlock as the matching permissions are granted."
                  : "You operate as an agent under your assigned partner, who manages your account status and scope."}
              </p>
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {permissions.length === 0 ? (
                  <p className="text-[13px] text-slate-400">
                    No permissions attached to your role yet.
                  </p>
                ) : (
                  permissions.map((p) => (
                    <div
                      key={p}
                      className="flex items-center gap-2.5 rounded-lg border border-line bg-sunken/60 px-3 py-2.5"
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-brand-600 ring-1 ring-line">
                        <Icon.Check width={14} height={14} />
                      </span>
                      <span className="font-mono text-[12px] text-slate-700">{p}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader title="Account details" />
            <dl className="divide-y divide-line-soft text-[13px]">
              {[
                ["Account ID", `#${user.id}`],
                ["Role", rs.label],
                ["Email", user.email],
                ...(user.partner_name
                  ? [["Parent partner", user.partner_name] as [string, string]]
                  : []),
                ["Joined", formatDate(user.created_at)],
                ["Status", user.is_active ? "Active" : "Disabled"],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3 px-5 py-3">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="truncate font-medium text-slate-900">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </>
    );
  }

  /* ----------------------------------------- Admin / staff dashboard */
  return (
    <>
      <PageHeader
        title={`${greeting}, ${user.name.split(" ")[0]}`}
        description="Live snapshot of accounts, revenue and recent gateway activity."
        action={
          canCreateUsers ? (
            <Link href="/directory">
              <Button variant="primary" icon={<Icon.Plus width={16} height={16} />}>
                {user.role === "partner" ? "Add agent" : "Create account"}
              </Button>
            </Link>
          ) : undefined
        }
      />

      {/* KPI row */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Revenue (7d)"
          value={<Money amount={weekTotal} />}
          icon={<Icon.Trend width={18} height={18} />}
          tone="emerald"
          footnote="vs. last week"
        />
        <StatCard
          label="Settled today"
          value={<Money amount={volume} />}
          icon={<Icon.Card width={18} height={18} />}
          tone="brand"
          footnote={`${settled.length} transactions`}
        />
        <StatCard
          label={loadingUsers ? "Accounts" : "Total accounts"}
          value={loadingUsers ? "—" : users.length}
          icon={<Icon.Users width={18} height={18} />}
          tone="sky"
          footnote={
            loadingUsers
              ? "From gateway API"
              : `${active.length} active · ${partners.length} partners`
          }
        />
        <StatCard
          label="Success rate"
          value={`${successRate}%`}
          icon={<Icon.Check width={18} height={18} />}
          tone="violet"
          footnote="7-day average"
        />
      </div>

      {/* Revenue chart + method split */}
      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Revenue this week"
            subtitle="Last 7 days"
            action={
              <Link href="/reports">
                <Button size="sm" variant="ghost">
                  Reports
                  <Icon.ChevronRight width={14} height={14} />
                </Button>
              </Link>
            }
          />
          <div className="p-5">
            <div className="flex h-52 items-end justify-between gap-3">
              {WEEK.map((w) => (
                <div key={w.day} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className="w-full rounded-t-lg bg-gradient-to-t from-brand-500 to-brand-400 transition-all duration-700 hover:from-brand-600 hover:to-brand-500"
                      style={{ height: `${(w.value / maxWeek) * 100}%` }}
                      title={`৳${w.value.toLocaleString()}`}
                    />
                  </div>
                  <span className="text-[11.5px] font-medium text-slate-500">
                    {w.day}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="By payment method" subtitle="Last 7 days" />
          <div className="space-y-4 p-5">
            {byMethod.map((m) => {
              const pct = Math.round((m.value / methodTotal) * 100);
              return (
                <div key={m.method}>
                  <div className="mb-1.5 flex items-center justify-between text-[12.5px]">
                    <span className="flex items-center gap-2 font-medium text-slate-700">
                      <span className={cn("h-2 w-2 rounded-full", METHOD_COLOR[m.method])} />
                      {m.method}
                    </span>
                    <span className="text-slate-500">{pct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-sunken">
                    <div
                      className={cn("h-full rounded-full transition-all duration-700", METHOD_COLOR[m.method])}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Recent transactions + accounts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Recent transactions"
            subtitle="Streaming live"
            action={
              <div className="flex items-center gap-2">
                <LiveToggle />
                <Link href="/transactions">
                  <Button size="sm" variant="ghost">
                    View all
                    <Icon.ChevronRight width={14} height={14} />
                  </Button>
                </Link>
              </div>
            }
          />
          <ul className="divide-y divide-line-soft">
            {recentTx.map((p) => {
              const ms = roleStyle("merchant");
              return (
                <li
                  key={p.id}
                  className={`flex items-center gap-3 px-5 py-3 transition-colors hover:bg-slate-50/70 ${
                    p.id === lastId ? "bg-emerald-50/50" : ""
                  }`}
                >
                  <Avatar name={p.customer} size="sm" color={ms.avatar} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-slate-900">
                      {p.customer}
                    </p>
                    <p className="truncate font-mono text-[11.5px] text-slate-500">
                      {p.id} · {p.method}
                    </p>
                  </div>
                  <Money amount={p.amount} className="hidden text-[13px] sm:block" />
                  <StatusPill value={p.status} />
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          {/* Role distribution (live) */}
          <Card>
            <CardHeader title="Accounts by role" subtitle="Live from gateway" />
            <div className="space-y-3.5 p-5">
              {loadingUsers ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))
              ) : (
                byRole.map(({ role, count }) => {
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
                        <div
                          className={cn("h-full rounded-full transition-all duration-700", s.avatar)}
                          style={{ width: `${Math.max(pct, count ? 4 : 0)}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>

          {/* Recently added (live) */}
          <Card>
            <CardHeader
              title="Recently added"
              action={
                <Link href="/directory">
                  <Button size="sm" variant="ghost">
                    All
                    <Icon.ChevronRight width={14} height={14} />
                  </Button>
                </Link>
              }
            />
            {loadingUsers ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-9 w-full" />
                ))}
              </div>
            ) : recent.length === 0 ? (
              <EmptyState
                icon={<Icon.Users width={20} height={20} />}
                title="No accounts yet"
              />
            ) : (
              <ul className="divide-y divide-line-soft">
                {recent.slice(0, 4).map((u) => {
                  const s = roleStyle(u.role);
                  return (
                    <li key={u.id} className="flex items-center gap-3 px-5 py-2.5">
                      <Avatar name={u.name} size="xs" color={s.avatar} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-medium text-slate-900">
                          {u.name}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {timeAgo(u.created_at)}
                        </p>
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
