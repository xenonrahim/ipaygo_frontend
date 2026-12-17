"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePermissions } from "@/store/hooks";
import {
  useGetMeQuery,
  useGetTransactionsQuery,
  useGetUsersQuery,
  useGetUserTransactionsQuery,
  type BalanceTransaction,
} from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Skeleton,
} from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { cn, formatDate, mfsTypeLabel, profilePath, roleStyle, timeAgo } from "@/lib/cn";
import { RequestDrawer } from "../transactions/RequestDrawer";
const AddMoneyDrawer = dynamic(() => import("../transactions/AddMoneyDrawer").then((m) => m.AddMoneyDrawer), { ssr: false });

const ROLE_ORDER = ["admin", "merchant", "partner", "agent"] as const;

const STATUS_DOT: Record<string, string> = {
  completed: "bg-emerald-500",
  pending: "bg-amber-500",
  processing: "bg-sky-500",
  draft: "bg-slate-400",
  failed: "bg-rose-500",
  cancelled: "bg-slate-400",
  reversed: "bg-slate-500",
};

const METHOD_COLOR: Record<string, string> = {
  bkash: "bg-pink-500",
  nagad: "bg-orange-500",
  rocket: "bg-violet-500",
  bank: "bg-sky-500",
  manual: "bg-slate-500",
  internal: "bg-indigo-500",
};

function CashflowChart({ txns }: { txns: BalanceTransaction[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const days = useMemo(() => {
    const out: { key: string; label: string; credit: number; debit: number; count: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString(undefined, { weekday: "short" });
      out.push({ key, label, credit: 0, debit: 0, count: 0 });
    }
    const map = new Map(out.map((d) => [d.key, d]));
    for (const t of txns) {
      if (t.status === "cancelled" || t.status === "failed") continue;
      const key = new Date(t.created_at).toISOString().slice(0, 10);
      const bucket = map.get(key);
      if (!bucket) continue;
      bucket.count += 1;
      if (t.type === "credit") bucket.credit += t.amount;
      else bucket.debit += t.amount;
    }
    return out;
  }, [txns]);

  const maxVal = Math.max(100, ...days.map((d) => Math.max(d.credit, d.debit)));

  return (
    <div className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            Credit (In)
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
            Debit (Out)
          </span>
        </div>
        {hoverIdx !== null && days[hoverIdx] ? (
          <span className="tnum text-[11.5px] font-medium text-slate-700">
            {days[hoverIdx].label}:{" "}
            <span className="text-emerald-700">+৳{days[hoverIdx].credit.toLocaleString()}</span> ·{" "}
            <span className="text-amber-700">−৳{days[hoverIdx].debit.toLocaleString()}</span> (
            {days[hoverIdx].count} txns)
          </span>
        ) : (
          <span className="text-[11.5px] text-slate-400">Last 7 days · hover bars for details</span>
        )}
      </div>

      <div className="relative h-[180px] w-full">
        <svg viewBox="0 0 420 150" className="h-full w-full overflow-visible" preserveAspectRatio="none">
          {[0.25, 0.5, 0.75, 1].map((frac) => {
            const y = 130 - frac * 115;
            return (
              <line
                key={frac}
                x1={0}
                x2={420}
                y1={y}
                y2={y}
                stroke="#eef0f6"
                strokeDasharray="3 3"
              />
            );
          })}
          <line x1={0} x2={420} y1={130} y2={130} stroke="#e5e8f0" />

          {days.map((d, i) => {
            const xBase = i * 60 + 14;
            const cH = Math.max(d.credit > 0 ? 4 : 0, (d.credit / maxVal) * 115);
            const dH = Math.max(d.debit > 0 ? 4 : 0, (d.debit / maxVal) * 115);
            const active = hoverIdx === i;
            return (
              <g
                key={d.key}
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={xBase - 6}
                  y={10}
                  width={44}
                  height={125}
                  rx={6}
                  fill={active ? "#f3f5fa" : "transparent"}
                />
                <rect
                  x={xBase}
                  y={130 - cH}
                  width={13}
                  height={cH}
                  rx={3}
                  fill="#10b981"
                  opacity={active || hoverIdx === null ? 0.92 : 0.45}
                />
                <rect
                  x={xBase + 16}
                  y={130 - dH}
                  width={13}
                  height={dH}
                  rx={3}
                  fill="#f59e0b"
                  opacity={active || hoverIdx === null ? 0.92 : 0.45}
                />
                <text
                  x={xBase + 15}
                  y={145}
                  textAnchor="middle"
                  fontSize="10"
                  fill={active ? "#0f172a" : "#64748b"}
                  fontWeight={active ? "600" : "500"}
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const { user, canReadUsers, has } = usePermissions();
  const canReadTxns = has("transactions:read");
  const canRequestMove = has("transactions:create") && user?.role !== "admin";
  const [reqOpen, setReqOpen] = useState(false);
  const [reqDir, setReqDir] = useState<"deposit" | "withdraw">("deposit");
  const [addMoneyOpen, setAddMoneyOpen] = useState(false);

  useGetMeQuery(undefined, { skip: !user, pollingInterval: 8000 });
  const { data: usersData, isLoading: loadingUsers } = useGetUsersQuery(undefined, {
    skip: !canReadUsers,
  });
  const { data: globalTxnData } = useGetTransactionsQuery(
    { limit: 200 },
    { skip: !canReadTxns, pollingInterval: 5000 }
  );
  const { data: selfTxnData } = useGetUserTransactionsQuery(user?.id ?? 0, {
    skip: !user || canReadTxns,
    pollingInterval: 5000,
  });

  const txns = useMemo(
    () => (canReadTxns ? globalTxnData?.transactions : selfTxnData?.transactions) ?? [],
    [canReadTxns, globalTxnData, selfTxnData]
  );

  const methodBreakdown = useMemo(() => {
    const totals: Record<string, number> = {};
    let grand = 0;
    for (const t of txns) {
      if (t.status !== "completed") continue;
      const m = (t.mfs_provider || t.method || "manual").toLowerCase();
      totals[m] = (totals[m] ?? 0) + t.amount;
      grand += t.amount;
    }
    return Object.entries(totals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([method, amount]) => ({
        method,
        amount,
        pct: grand > 0 ? Math.round((amount / grand) * 100) : 0,
      }));
  }, [txns]);

  const isPartner = user?.role === "partner";

  const partnerMetrics = useMemo(() => {
    const agents = usersData?.users?.filter((u) => u.role === "agent") ?? [];
    const activeAgents = agents.filter((a) => a.is_active);
    const offlineAgents = agents.filter((a) => !a.is_active);
    const agentIds = new Set(agents.map((a) => a.id));

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    let todayVolume = 0;
    let todayCount = 0;
    let monthVolume = 0;
    let monthCount = 0;
    let totalCommission = 0;

    const perAgent = new Map<
      number,
      {
        txnCount: number;
        todayVolume: number;
        monthVolume: number;
        totalVolume: number;
        commission: number;
      }
    >();
    for (const a of agents) {
      perAgent.set(a.id, {
        txnCount: 0,
        todayVolume: 0,
        monthVolume: 0,
        totalVolume: 0,
        commission: 0,
      });
    }

    for (const t of txns) {
      if (t.status !== "completed" || t.method === "mirror") continue;
      const ts = new Date(t.created_at).getTime();
      const isToday = ts >= todayStart;
      const isMonth = ts >= monthStart;

      if (isToday) {
        todayVolume += t.amount;
        todayCount += 1;
      }
      if (isMonth) {
        monthVolume += t.amount;
        monthCount += 1;
      }
      totalCommission += t.commission_amount ?? 0;

      const matchedAgentId = agentIds.has(t.user_id)
        ? t.user_id
        : t.counterparty_id && agentIds.has(t.counterparty_id)
        ? t.counterparty_id
        : null;

      if (matchedAgentId !== null) {
        const entry = perAgent.get(matchedAgentId);
        if (entry) {
          entry.txnCount += 1;
          entry.totalVolume += t.amount;
          entry.commission += t.commission_amount ?? 0;
          if (isToday) entry.todayVolume += t.amount;
          if (isMonth) entry.monthVolume += t.amount;
        }
      }
    }

    const agentRows = agents
      .map((agent) => ({
        agent,
        ...(perAgent.get(agent.id) ?? {
          txnCount: 0,
          todayVolume: 0,
          monthVolume: 0,
          totalVolume: 0,
          commission: 0,
        }),
      }))
      .sort((a, b) => b.monthVolume - a.monthVolume || b.txnCount - a.txnCount);

    return {
      agents,
      activeAgents,
      offlineAgents,
      todayVolume,
      todayCount,
      monthVolume,
      monthCount,
      totalCommission,
      agentRows,
    };
  }, [usersData, txns]);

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

  const completedVolume = txns
    .filter((t) => t.status === "completed")
    .reduce((s, t) => s + t.amount, 0);
  const pendingCount = txns.filter((t) => t.status === "pending").length;
  const credited = txns
    .filter((t) => t.type === "credit" && t.status === "completed")
    .reduce((s, t) => s + t.amount, 0);
  const debited = txns
    .filter((t) => t.type === "debit" && t.status === "completed")
    .reduce((s, t) => s + t.amount, 0);
  const recentTx = txns.slice(0, 8);

  const rs = roleStyle(user.role);
  const kycLocked = Boolean(
    user.role !== "admin" && user.kyc_status && user.kyc_status !== "verified"
  );

  const kpis = isPartner
    ? [
        {
          label: "Today's volume",
          value: <Money amount={partnerMetrics.todayVolume} />,
          hint: `${partnerMetrics.todayCount} completed today`,
          icon: <Icon.Trend width={14} height={14} />,
          tone: "bg-brand-50 text-brand-600",
        },
        {
          label: "Monthly volume",
          value: <Money amount={partnerMetrics.monthVolume} />,
          hint: `${partnerMetrics.monthCount} completed this month`,
          icon: <Icon.Chart width={14} height={14} />,
          tone: "bg-emerald-50 text-emerald-600",
        },
        {
          label: "Commission earned",
          value: <Money amount={partnerMetrics.totalCommission} />,
          hint: `Dep ${user.deposit_commission_pct ?? 0}% · Wdr ${user.withdraw_commission_pct ?? 0}%`,
          icon: <Icon.Card width={14} height={14} />,
          tone: "bg-amber-50 text-amber-600",
        },
        {
          label: "Agents",
          value: loadingUsers
            ? "—"
            : `${partnerMetrics.activeAgents.length} / ${partnerMetrics.agents.length}`,
          hint: `${partnerMetrics.activeAgents.length} active · ${partnerMetrics.offlineAgents.length} offline`,
          icon: <Icon.Users width={14} height={14} />,
          tone: "bg-violet-50 text-violet-600",
        },
      ]
    : canReadUsers
    ? [
        {
          label: "Total balance",
          value: loadingUsers ? "—" : <Money amount={totalBalance} />,
          hint: negatives.length ? `${negatives.length} in overdraft` : "across all accounts",
          icon: <Icon.Card width={14} height={14} />,
          tone: "bg-brand-50 text-brand-600",
        },
        {
          label: "Credited",
          value: <Money amount={credited} />,
          hint: "completed inflows",
          icon: <Icon.Plus width={14} height={14} />,
          tone: "bg-emerald-50 text-emerald-600",
        },
        {
          label: "Debited",
          value: <Money amount={debited} />,
          hint: "completed outflows",
          icon: <Icon.Trend width={14} height={14} />,
          tone: "bg-amber-50 text-amber-600",
        },
        {
          label: "Accounts",
          value: loadingUsers ? "—" : String(users.length),
          hint: `${active.length} active · ${partners.length} partners`,
          icon: <Icon.Users width={14} height={14} />,
          tone: "bg-violet-50 text-violet-600",
        },
      ]
    : [
        {
          label: "Your balance",
          value: <Money amount={user.balance} />,
          hint:
            user.credit_limit > 0
              ? `available ৳${(user.balance + user.credit_limit).toLocaleString()}`
              : "current wallet",
          icon: <Icon.Card width={14} height={14} />,
          tone: user.balance < 0 ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600",
        },
        {
          label: "Completed volume",
          value: <Money amount={completedVolume} />,
          hint: `${txns.filter((t) => t.status === "completed").length} completed txns`,
          icon: <Icon.Trend width={14} height={14} />,
          tone: "bg-brand-50 text-brand-600",
        },
        {
          label: "Pending requests",
          value: String(pendingCount),
          hint: "awaiting review",
          icon: <Icon.Receipt width={14} height={14} />,
          tone: "bg-amber-50 text-amber-600",
        },
        {
          label: "Credited / Debited",
          value: `৳${credited.toLocaleString()}`,
          hint: `debited ৳${debited.toLocaleString()}`,
          icon: <Icon.Plus width={14} height={14} />,
          tone: "bg-violet-50 text-violet-600",
        },
      ];

  return (
    <>
      {kycLocked && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-white p-5 shadow-card">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Icon.Lock width={20} height={20} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[14.5px] font-semibold text-slate-900">
                    {user.kyc_status === "rejected"
                      ? "Account Verification Rejected"
                      : "Account Pending Admin Verification"}
                  </h2>
                  <Badge
                    className={
                      user.kyc_status === "rejected"
                        ? "bg-rose-50 text-rose-700 ring-rose-600/20"
                        : "bg-amber-50 text-amber-700 ring-amber-600/20"
                    }
                    dot={user.kyc_status === "rejected" ? "bg-rose-500" : "bg-amber-500"}
                  >
                    {user.kyc_status === "rejected" ? "Rejected" : "Pending"}
                  </Badge>
                </div>
                <p className="mt-1 text-[12.5px] leading-5 text-slate-500">
                  {user.kyc_status === "rejected"
                    ? user.kyc_note || "Your KYC submission was rejected. Please update your details and resubmit."
                    : "All modules (Transactions, MFS Accounts, Reports, and Deposits/Withdrawals) are disabled until an administrator verifies your account."}
                </p>
              </div>
            </div>
            <Link
              href="/account"
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-brand-600 px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-brand-700"
            >
              {user.kyc_status === "rejected" ? "Resubmit KYC" : "View KYC Details"}
            </Link>
          </div>
        </div>
      )}

      {!kycLocked && canRequestMove && user.role !== "merchant" && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3 shadow-card">
          <div>
            <p className="text-[13.5px] font-semibold text-slate-900">
              Manual Deposit &amp; Withdrawal
            </p>
            <p className="text-[12px] text-slate-500">
              Submit a manual deposit or withdrawal request for admin review · Available{" "}
              <span className="font-semibold text-emerald-700">
                <Money amount={user.balance + user.credit_limit} />
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              icon={<Icon.Card width={14} height={14} />}
              onClick={() => setAddMoneyOpen(true)}
            >
              Add Money (Gateway)
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<Icon.Plus width={14} height={14} />}
              onClick={() => {
                setReqDir("deposit");
                setReqOpen(true);
              }}
            >
              Manual Deposit
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<Icon.ArrowDown width={14} height={14} />}
              onClick={() => {
                setReqDir("withdraw");
                setReqOpen(true);
              }}
            >
              Manual Withdraw
            </Button>
          </div>
        </div>
      )}

      {/* 4-Column Elevated Metric Cards */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((c) => (
          <Card key={c.label} className="p-4 transition-shadow duration-200 hover:shadow-pop">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-[12px] font-medium text-slate-500">{c.label}</p>
              <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg", c.tone)}>
                {c.icon}
              </span>
            </div>
            <p className="tnum mt-2 truncate text-[21px] font-bold leading-none tracking-[-0.02em] text-slate-900">
              {c.value}
            </p>
            <p className="mt-1.5 truncate text-[11.5px] text-slate-400">{c.hint}</p>
          </Card>
        ))}
      </div>


      {/* Partner Agent-wise Performance Overview */}
      {isPartner && (
        <Card className="mb-4">
          <CardHeader
            title="Agent Performance"
            subtitle={`${partnerMetrics.activeAgents.length} active · ${partnerMetrics.offlineAgents.length} offline`}
            action={
              <div className="flex items-center gap-1">
                <Link href="/network">
                  <Button size="sm" variant="ghost">
                    Manage
                  </Button>
                </Link>
                <Link href="/reports">
                  <Button size="sm" variant="ghost">
                    Reports &amp; Export
                    <Icon.ChevronRight width={14} height={14} />
                  </Button>
                </Link>
              </div>
            }
          />
          {loadingUsers ? (
            <div className="space-y-2.5 p-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : partnerMetrics.agentRows.length === 0 ? (
            <p className="p-6 text-center text-[12.5px] text-slate-400">
              No agents assigned to your network yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12.5px]">
                <thead className="border-y border-line-soft bg-slate-50/70 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Agent</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-right">Balance</th>
                    <th className="px-3 py-2.5 text-right">Txns</th>
                    <th className="px-3 py-2.5 text-right">Today</th>
                    <th className="px-3 py-2.5 text-right">This Month</th>
                    <th className="px-4 py-2.5 text-right">Commission</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {partnerMetrics.agentRows.slice(0, 8).map((row) => (
                    <tr key={row.agent.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-4 py-2.5">
                        <Link
                          href={profilePath(row.agent)}
                          className="flex items-center gap-2.5 font-medium text-slate-900 hover:text-brand-600"
                        >
                          <Avatar name={row.agent.name} size="xs" color="bg-emerald-600" />
                          <span className="truncate">{row.agent.name}</span>
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge
                          className={
                            row.agent.is_active
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                              : "bg-slate-100 text-slate-600 ring-slate-500/15"
                          }
                          dot={row.agent.is_active ? "bg-emerald-500" : "bg-slate-400"}
                        >
                          {row.agent.is_active ? "Active" : "Offline"}
                        </Badge>
                      </td>
                      <td className="tnum px-3 py-2.5 text-right font-medium text-slate-800">
                        <Money amount={row.agent.balance} />
                      </td>
                      <td className="tnum px-3 py-2.5 text-right text-slate-600">
                        {row.txnCount}
                      </td>
                      <td className="tnum px-3 py-2.5 text-right text-slate-700">
                        <Money amount={row.todayVolume} />
                      </td>
                      <td className="tnum px-3 py-2.5 text-right font-medium text-slate-900">
                        <Money amount={row.monthVolume} />
                      </td>
                      <td className="tnum px-4 py-2.5 text-right font-semibold text-emerald-700">
                        <Money amount={row.commission} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Real-time Cashflow Graph + Breakdown */}
      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Cashflow & Transaction Trend"
            subtitle="7-day real-time credit vs debit volume"
          />
          <CashflowChart txns={txns} />
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Volume by Channel" subtitle="Completed transactions by method" />
          <div className="space-y-3 p-4">
            {methodBreakdown.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-slate-400">
                No completed transactions yet.
              </p>
            ) : (
              methodBreakdown.map((m) => (
                <div key={m.method}>
                  <div className="mb-1 flex items-center justify-between text-[12.5px]">
                    <span className="flex items-center gap-2 font-medium capitalize text-slate-700">
                      <span className={cn("h-2 w-2 rounded-full", METHOD_COLOR[m.method] ?? "bg-slate-400")} />
                      {m.method}
                    </span>
                    <span className="tnum text-[12px] font-semibold text-slate-800">
                      <Money amount={m.amount} /> ({m.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-sunken">
                    <div
                      className={cn("h-full rounded-full transition-all duration-700", METHOD_COLOR[m.method] ?? "bg-brand-500")}
                      style={{ width: `${Math.max(m.pct, 4)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Live Recent Transactions + Account / Role Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Real-time transactions"
            subtitle="Auto-updating every 5 seconds"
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
              body="Transactions will appear here live as they happen."
            />
          ) : (
            <ul className="divide-y divide-line-soft">
              {recentTx.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-slate-50/70">
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                      t.type === "credit" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                    )}
                  >
                    <Icon.Plus width={14} height={14} className={t.type === "debit" ? "rotate-45" : ""} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[13px] font-medium text-slate-900">
                        {canReadUsers ? t.user_name : t.reference}
                      </p>
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold capitalize text-slate-600">
                        <span className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT[t.status] ?? "bg-slate-400")} />
                        {t.status}
                      </span>
                    </div>
                    <p className="truncate text-[11.5px] text-slate-400">
                      <span className="capitalize">{t.method}</span>
                      {t.mfs_type ? ` · ${mfsTypeLabel(t.mfs_type)}` : ""}
                      {t.note ? ` · ${t.note}` : ""} · {timeAgo(t.created_at)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "tnum whitespace-nowrap text-[13px] font-semibold",
                      t.type === "credit" ? "text-emerald-700" : "text-amber-700"
                    )}
                  >
                    {t.type === "credit" ? "+" : "−"}
                    <Money amount={t.amount} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-4 lg:col-span-2">
          {canReadUsers ? (
            <>
              <Card>
                <CardHeader
                  title={isPartner ? "Agent status" : "Accounts by role"}
                  subtitle={isPartner ? "Active vs offline agents" : "Live from gateway"}
                />
                <div className="space-y-3 p-4">
                  {loadingUsers ? (
                    Array.from({ length: isPartner ? 2 : 4 }).map((_, i) => (
                      <Skeleton key={i} className="h-8 w-full" />
                    ))
                  ) : isPartner ? (
                    [
                      {
                        label: "Active agents",
                        count: partnerMetrics.activeAgents.length,
                        dot: "bg-emerald-500",
                        bar: "bg-emerald-500",
                      },
                      {
                        label: "Offline agents",
                        count: partnerMetrics.offlineAgents.length,
                        dot: "bg-slate-400",
                        bar: "bg-slate-400",
                      },
                    ].map((item) => {
                      const denom = partnerMetrics.agents.length || 1;
                      const pct = Math.round((item.count / denom) * 100);
                      return (
                        <div key={item.label}>
                          <div className="mb-1 flex items-center justify-between text-[12.5px]">
                            <span className="flex items-center gap-2 font-medium text-slate-700">
                              <span className={cn("h-2 w-2 rounded-full", item.dot)} />
                              {item.label}
                            </span>
                            <span className="tnum text-slate-500">{item.count}</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-sunken">
                            <div
                              className={cn("h-full rounded-full transition-all duration-700", item.bar)}
                              style={{ width: `${Math.max(pct, item.count ? 4 : 0)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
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
                    {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
                  </div>
                ) : (
                  <ul className="divide-y divide-line-soft">
                    {recent.map((u) => {
                      const s = roleStyle(u.role);
                      return (
                        <li key={u.id}>
                          <Link
                            href={profilePath(u)}
                            className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-slate-50"
                          >
                            <Avatar name={u.name} size="xs" color={s.avatar} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[12.5px] font-medium text-slate-900">{u.name}</p>
                              <p className="truncate text-[11px] text-slate-500">{timeAgo(u.created_at)}</p>
                            </div>
                            <Badge className={s.badge}>{s.label}</Badge>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            </>
          ) : (
            <Card>
              <CardHeader title="Account" subtitle="Your verified profile details" />
              <dl className="grid grid-cols-1 gap-px bg-line-soft sm:grid-cols-2 lg:grid-cols-1">
                {[
                  ["Name", user.name],
                  ["Role", rs.label],
                  ["Email", user.email],
                  ...(user.partner_name ? [["Parent partner", user.partner_name] as [string, string]] : []),
                  ["Joined", formatDate(user.created_at)],
                  ["Status", user.is_active ? "Active" : "Blocked"],
                ].map(([k, v]) => (
                  <div key={k} className="bg-white px-4 py-2.5">
                    <dt className="text-[11.5px] text-slate-500">{k}</dt>
                    <dd className="mt-0.5 text-[13px] font-medium text-slate-900">{v}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}
        </div>
      </div>
      {kycLocked && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-white p-5 shadow-card">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Icon.Lock width={20} height={20} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[14.5px] font-semibold text-slate-900">
                    {user.kyc_status === "rejected"
                      ? "Account Verification Rejected"
                      : "Account Pending Admin Verification"}
                  </h2>
                  <Badge
                    className={
                      user.kyc_status === "rejected"
                        ? "bg-rose-50 text-rose-700 ring-rose-600/20"
                        : "bg-amber-50 text-amber-700 ring-amber-600/20"
                    }
                    dot={user.kyc_status === "rejected" ? "bg-rose-500" : "bg-amber-500"}
                  >
                    {user.kyc_status === "rejected" ? "Rejected" : "Pending"}
                  </Badge>
                </div>
                <p className="mt-1 text-[12.5px] leading-5 text-slate-500">
                  {user.kyc_status === "rejected"
                    ? user.kyc_note || "Your KYC submission was rejected. Please update your details and resubmit."
                    : "All modules (Transactions, MFS Accounts, Reports, and Deposits/Withdrawals) are disabled until an administrator verifies your account."}
                </p>
              </div>
            </div>
            <Link
              href="/account"
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-brand-600 px-4 text-[12.5px] font-semibold text-white transition-colors hover:bg-brand-700"
            >
              {user.kyc_status === "rejected" ? "Resubmit KYC" : "View KYC Details"}
            </Link>
          </div>
        </div>
      )}

      {!kycLocked && canRequestMove && user.role !== "merchant" && (
        <>
          <RequestDrawer
            open={reqOpen}
            onClose={() => setReqOpen(false)}
            initialDirection={reqDir}
          />
          <AddMoneyDrawer
            open={addMoneyOpen}
            onClose={() => setAddMoneyOpen(false)}
          />
        </>
      )}
    </>
  );
}
