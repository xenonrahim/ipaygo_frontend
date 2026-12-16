"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import { startImpersonation, type User } from "@/store/authSlice";
import {
  useGetTransactionsQuery,
  useGetUsersQuery,
  useImpersonateMutation,
  useReviewKYCMutation,
  useSyncUserUpstreamMutation,
  useUpdateUserStatusMutation,
} from "@/store/apiSlice";
const MoneyDrawer = dynamic(() => import("../directory/MoneyDrawer").then((m) => m.MoneyDrawer), { ssr: false });
const EditAccountDrawer = dynamic(() => import("../directory/EditAccountDrawer").then((m) => m.EditAccountDrawer), { ssr: false });
const CreateAccountDrawer = dynamic(() => import("../directory/CreateAccountDrawer").then((m) => m.CreateAccountDrawer), { ssr: false });
const DeleteAccountModal = dynamic(() => import("../directory/DeleteAccountModal").then((m) => m.DeleteAccountModal), { ssr: false });
const UserRatesModal = dynamic(() => import("@/components/ui/UserRatesModal").then((m) => m.UserRatesModal), { ssr: false });
const UserUpstreamModal = dynamic(() => import("@/components/ui/UserUpstreamModal").then((m) => m.UserUpstreamModal), { ssr: false });
import { ConfirmModal } from "@/components/ui/ConfirmModal";
const SetPasswordModal = dynamic(() => import("@/components/ui/SetPasswordModal").then((m) => m.SetPasswordModal), { ssr: false });
const UserActivityModal = dynamic(() => import("@/components/ui/UserActivityModal").then((m) => m.UserActivityModal), { ssr: false });
import { Icon } from "@/components/ui/Icons";
import { Menu, type MenuItem } from "@/components/ui/Menu";
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Select,
  Skeleton,
  StatCard,
} from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { cn, formatDate, profilePath, roleStyle } from "@/lib/cn";
import { Pagination, usePagination } from "@/components/ui/Pagination";

type StatusTab = "all" | "active" | "disabled";
type BalanceFilter = "all" | "credit" | "zero" | "overdue";
type SortKey = "balance" | "name" | "joined" | "pending";
type ActivityFilter = "" | "pending" | "completed" | "failed" | "reversed";

const ACTIVITY_LABEL: Record<Exclude<ActivityFilter, "">, string> = {
  pending: "pending",
  completed: "completed",
  failed: "rejected",
  reversed: "reversed",
};
const ACTIVITY_BADGE: Record<Exclude<ActivityFilter, "">, string> = {
  pending: "bg-amber-100 text-amber-700",
  completed: "bg-emerald-100 text-emerald-700",
  failed: "bg-rose-100 text-rose-700",
  reversed: "bg-slate-200 text-slate-600",
};

const STATUS_TABS: { value: StatusTab; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "disabled", label: "Disabled" },
];

export default function AgentsPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, has, canCreateUsers, canUpdateUsers, canDeleteUsers } = usePermissions();
  const canReadTxns = has("transactions:read");
  const canManageBalance = useAppSelector((st) => st.auth.permissions.includes("balance:manage"));
  const isAdmin = user?.role === "admin";

  const [query, setQuery] = useState("");
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [partnerF, setPartnerF] = useState<string>("");
  const [balanceF, setBalanceF] = useState<BalanceFilter>("all");
  const [activityF, setActivityF] = useState<ActivityFilter>("");
  const [sortKey, setSortKey] = useState<SortKey>("balance");
  const [impId, setImpId] = useState<number | null>(null);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [moneyTarget, setMoneyTarget] = useState<User | null>(null);
  const [moneyDir, setMoneyDir] = useState<"add" | "withdraw">("add");
  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [ratesTarget, setRatesTarget] = useState<User | null>(null);
  const [kycConfirm, setKycConfirm] = useState<{
    user: User;
    status: "verified" | "pending";
  } | null>(null);
  const [activityTarget, setActivityTarget] = useState<{ user: User; status: string } | null>(null);
  const [upstreamTarget, setUpstreamTarget] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<User | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const { data, isLoading } = useGetUsersQuery({ role: "agent" });
  const { data: partnersData } = useGetUsersQuery({ role: "partner" }, { skip: !isAdmin });
  const { data: txnData } = useGetTransactionsQuery({ limit: 500 }, { skip: !canReadTxns });
  const [impersonate] = useImpersonateMutation();
  const [updateStatus] = useUpdateUserStatusMutation();
  const [reviewKYC] = useReviewKYCMutation();
  const [syncUserUpstream] = useSyncUserUpstreamMutation();
  const [syncingId, setSyncingId] = useState<number | null>(null);

  const all = useMemo(() => data?.users ?? [], [data]);
  const partners = useMemo(() => partnersData?.users ?? [], [partnersData]);
  const txns = useMemo(() => txnData?.transactions ?? [], [txnData]);

  const partnerNameById = useMemo(() => {
    const map: Record<number, string> = {};
    for (const p of partners) map[p.id] = p.name;
    return map;
  }, [partners]);

  const stats = useMemo(() => {
    const byStatus: Record<number, Record<string, number>> = {};
    const volume: Record<number, number> = {};
    for (const t of txns) {
      (byStatus[t.user_id] ??= {})[t.status] = (byStatus[t.user_id]?.[t.status] ?? 0) + 1;
      if (t.status === "completed") volume[t.user_id] = (volume[t.user_id] ?? 0) + t.amount;
    }
    return { byStatus, volume };
  }, [txns]);

  const countOf = (id: number, status: string) => stats.byStatus[id]?.[status] ?? 0;

  const agents = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pid = partnerF ? Number(partnerF) : null;
    let list = all.filter((a) => {
      if (statusTab === "active" && !a.is_active) return false;
      if (statusTab === "disabled" && a.is_active) return false;
      if (pid !== null && a.partner_id !== pid) return false;
      if (balanceF === "credit" && a.balance <= 0) return false;
      if (balanceF === "zero" && a.balance !== 0) return false;
      if (balanceF === "overdue" && a.balance >= 0) return false;
      if (activityF && (stats.byStatus[a.id]?.[activityF] ?? 0) <= 0) return false;
      if (
        q &&
        !a.name.toLowerCase().includes(q) &&
        !a.email.toLowerCase().includes(q) &&
        !(a.partner_name ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    list = [...list].sort((a, b) => {
      switch (sortKey) {
        case "name":
          return a.name.localeCompare(b.name);
        case "joined":
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        case "pending":
          return (stats.byStatus[b.id]?.["pending"] ?? 0) - (stats.byStatus[a.id]?.["pending"] ?? 0);
        default:
          return b.balance - a.balance;
      }
    });
    return list;
  }, [all, query, statusTab, partnerF, balanceF, activityF, sortKey, stats]);

  const pg = usePagination(agents, 8);

  const as = roleStyle("agent");
  const active = all.filter((a) => a.is_active).length;
  const totalBalance = all.reduce((s, a) => s + a.balance, 0);
  const pendingTotal = all.reduce((sum, a) => sum + countOf(a.id, "pending"), 0);
  const totalVolume = all.reduce((sum, a) => sum + (stats.volume[a.id] ?? 0), 0);
  const filtersOn =
    statusTab !== "all" ||
    partnerF !== "" ||
    balanceF !== "all" ||
    activityF !== "" ||
    query.trim() !== "";

  const loginAs = async (a: User) => {
    setImpId(a.id);
    try {
      const session = await impersonate(a.id).unwrap();
      dispatch(startImpersonation(session));
      dispatch(
        pushToast({
          tone: "info",
          title: `Signed in as ${a.name}`,
          body: "Viewing the console as this agent.",
        })
      );
      router.push("/overview");
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Could not sign in", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setImpId(null);
    }
  };

  const toggleStatus = async (a: User) => {
    const next = !a.is_active;
    setPendingId(a.id);
    try {
      await updateStatus({ id: a.id, is_active: next }).unwrap();
      dispatch(
        pushToast({
          tone: next ? "success" : "warning",
          title: next ? "Agent enabled" : "Agent blocked",
          body: `${a.name} ${next ? "can sign in again." : "can no longer sign in."}`,
        })
      );
      dispatch(
        notify({
          tone: next ? "success" : "warning",
          title: next ? `${a.name} enabled` : `${a.name} blocked`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Update failed", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setPendingId(null);
    }
  };

  const toggleKyc = async (a: User, status: "verified" | "pending") => {
    setPendingId(a.id);
    try {
      await reviewKYC({ id: a.id, status }).unwrap();
      dispatch(pushToast({ tone: status === "verified" ? "success" : "info", title: status === "verified" ? "KYC verified" : "KYC set to pending", body: `${a.name} KYC updated.` }));
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "KYC update failed", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setPendingId(null);
    }
  };

  const handleSyncUpstream = async (a: User) => {
    setSyncingId(a.id);
    try {
      const res = await syncUserUpstream({ id: a.id }).unwrap();
      if (res.synced) {
        dispatch(
          pushToast({
            tone: "success",
            title: "Synced to upstream panel",
            body: `${a.name} created as member #${res.user.upstream_member_id ?? ""}.`,
          })
        );
      } else {
        dispatch(
          pushToast({
            tone: "danger",
            title: "Upstream sync failed",
            body: res.error || "Could not create member on upstream panel.",
          })
        );
      }
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(
        pushToast({
          tone: "danger",
          title: "Upstream sync failed",
          body: e?.data?.error ?? "Request failed.",
        })
      );
    } finally {
      setSyncingId(null);
    }
  };

  const rowMenu = (a: User): (MenuItem | "divider")[] => {
    const items: (MenuItem | "divider")[] = [
      { label: "View profile & MFS", icon: <Icon.Eye width={15} height={15} />, onClick: () => router.push(profilePath(a)) },
      { label: "MFS & charge rates", icon: <Icon.Chart width={15} height={15} />, onClick: () => setRatesTarget(a) },
    ];
    if (isAdmin) {
      items.push({ label: "Panel response", icon: <Icon.Plug width={15} height={15} />, onClick: () => setUpstreamTarget(a) });
    }
    if (canUpdateUsers) {
      items.push({ label: "Edit profile", icon: <Icon.Edit width={15} height={15} />, onClick: () => setEditTarget(a) });
    }
    if (isAdmin) {
      items.push({ label: "Change password", icon: <Icon.Lock width={15} height={15} />, onClick: () => setPasswordTarget(a) });
    }
    if (isAdmin && a.kyc_status !== "verified") {
      items.push({
        label: "Verify KYC",
        icon: <Icon.Shield width={15} height={15} />,
        onClick: () => setKycConfirm({ user: a, status: "verified" }),
        disabled: pendingId === a.id,
      });
    }
    if (isAdmin && a.is_active && a.id !== user?.id) {
      items.push({ label: "Login as", icon: <Icon.Logout width={15} height={15} />, onClick: () => loginAs(a), disabled: impId === a.id });
    }
    if (canUpdateUsers && a.id !== user?.id) {
      items.push("divider", {
        label: a.is_active ? "Block account" : "Unblock account",
        icon: <Icon.Power width={15} height={15} />,
        tone: a.is_active ? "danger" : "default",
        onClick: () => toggleStatus(a),
        disabled: pendingId === a.id,
      });
    }
    if (canDeleteUsers && a.id !== user?.id) {
      if (!canUpdateUsers) items.push("divider");
      items.push({
        label: "Delete permanently",
        icon: <Icon.X width={15} height={15} />,
        tone: "danger",
        onClick: () => setDeleteTarget(a),
      });
    }
    return items;
  };

  if (!user) return null;

  return (
    <>
      <PageHeader
        title="Agents"
        description="MFS cash-point agent accounts — float balances, assigned partners, volume and pending activity."
        icon={<Icon.User width={20} height={20} />}
        action={
          canCreateUsers ? (
            <Button variant="primary" icon={<Icon.Plus width={16} height={16} />} onClick={() => setCreateOpen(true)}>
              Create agent
            </Button>
          ) : undefined
        }
      />

      <Card className="mb-3 grid grid-cols-2 divide-y divide-line-soft sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="px-3.5 py-2.5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="mt-1.5 h-5 w-16" />
              </div>
            ))
          : [
              {
                label: "Total agents",
                value: String(all.length),
                hint: `${active} active · ${all.length - active} off`,
                icon: <Icon.User width={14} height={14} />,
                tone: "bg-violet-50 text-violet-600",
              },
              {
                label: "Agent float",
                value: <Money amount={totalBalance} />,
                hint: "combined balance",
                icon: <Icon.Card width={14} height={14} />,
                tone: totalBalance < 0 ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600",
              },
              {
                label: "Pending requests",
                value: String(pendingTotal),
                hint: "awaiting review",
                icon: <Icon.Receipt width={14} height={14} />,
                tone: "bg-amber-50 text-amber-600",
              },
              {
                label: "Completed volume",
                value: <Money amount={totalVolume} />,
                hint: "across all agents",
                icon: <Icon.Trend width={14} height={14} />,
                tone: "bg-brand-50 text-brand-600",
              },
            ].map((c) => (
              <div key={c.label} className="min-w-0 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded", c.tone)}>
                    {c.icon}
                  </span>
                  <p className="truncate text-[11.5px] font-medium text-slate-500">{c.label}</p>
                </div>
                <p className="tnum mt-1 truncate text-[17px] font-semibold leading-none tracking-[-0.02em] text-slate-900">
                  {c.value}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-slate-400">{c.hint}</p>
              </div>
            ))}
      </Card>

      <Card>
        <div className="flex flex-col gap-2.5 border-b border-line-soft px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-sunken p-1">
              {STATUS_TABS.map((t) => (
                <button
                  key={t.value}
                  onClick={() => setStatusTab(t.value)}
                  className={cn(
                    "cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium transition-all duration-150",
                    statusTab === t.value ? "bg-white text-slate-900 shadow-card" : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-[210px] xl:hidden">
              <Icon.Search width={15} height={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search agents…"
                aria-label="Search agents"
                className="h-8.5 w-full rounded-lg border border-line bg-white pl-8 pr-3 text-[12.5px] text-slate-900 placeholder:text-slate-400 transition-all duration-150 hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center xl:justify-end">
            {isAdmin && partners.length > 0 && (
              <Select value={partnerF} onChange={(e) => setPartnerF(e.target.value)} className="w-full sm:w-[140px]">
                <option value="">All partners</option>
                {partners.map((p) => (
                  <option key={p.id} value={String(p.id)}>{p.name}</option>
                ))}
              </Select>
            )}
            <Select value={activityF} onChange={(e) => setActivityF(e.target.value as ActivityFilter)} className="w-full sm:w-[130px]">
              <option value="">All activity</option>
              <option value="pending">Has pending</option>
              <option value="completed">Has completed</option>
              <option value="failed">Has rejected</option>
              <option value="reversed">Has reversed</option>
            </Select>
            <Select value={balanceF} onChange={(e) => setBalanceF(e.target.value as BalanceFilter)} className="w-full sm:w-[130px]">
              <option value="all">All balances</option>
              <option value="credit">In credit (+)</option>
              <option value="zero">Zero balance</option>
              <option value="overdue">Overdue (−)</option>
            </Select>
            <Select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)} className="w-full sm:w-[130px]">
              <option value="balance">Sort: Balance</option>
              <option value="pending">Sort: Pending</option>
              <option value="name">Sort: Name</option>
              <option value="joined">Sort: Newest</option>
            </Select>
            <div className="relative hidden xl:block xl:w-[190px]">
              <Icon.Search width={15} height={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search agents…"
                aria-label="Search agents"
                className="h-9.5 w-full rounded-lg border border-line bg-white pl-8 pr-3 text-[12.5px] text-slate-900 placeholder:text-slate-400 transition-all duration-150 hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
              />
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : agents.length === 0 ? (
          <EmptyState
            icon={<Icon.User width={20} height={20} />}
            title={filtersOn ? "No matching agents" : "No agents yet"}
            body={filtersOn ? "Try different filters or clear the search." : "Create an agent account to see it here."}
            action={
              filtersOn ? (
                <Button onClick={() => { setQuery(""); setStatusTab("all"); setPartnerF(""); setBalanceF("all"); setActivityF(""); }}>Clear filters</Button>
              ) : canCreateUsers ? (
                <Button variant="primary" onClick={() => setCreateOpen(true)}>Create agent</Button>
              ) : undefined
            }
          />
        ) : (
          <div className="h-scroll overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left">
              <thead>
                <tr className="border-y border-line-soft bg-slate-50/80 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-3 py-3">Owner / Partner</th>
                  <th className="px-3 py-3 text-right">Balance</th>
                  <th className="px-3 py-3 text-right">Volume</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {pg.slice.map((a) => {
                  const badgeStatus = (activityF || "pending") as Exclude<ActivityFilter, "">;
                  const badgeCount = countOf(a.id, badgeStatus);
                  const partnerLabel = a.partner_name || (a.partner_id ? partnerNameById[a.partner_id] : undefined);
                  return (
                    <tr key={a.id} className="transition-colors hover:bg-slate-50/90">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <button onClick={() => router.push(profilePath(a))} className="flex cursor-pointer items-center gap-3 text-left">
                            <Avatar name={a.name} size="sm" color={as.avatar} />
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-semibold text-slate-900 hover:text-brand-700">
                                {a.name}
                              </p>
                              <p className="truncate text-[11.5px] text-slate-500">{a.email}</p>
                            </div>
                          </button>
                          {badgeCount > 0 && (
                            <button
                              type="button"
                              onClick={() => setActivityTarget({ user: a, status: badgeStatus })}
                              className={cn(
                                "shrink-0 cursor-pointer rounded-full px-2 py-0.5 text-[10.5px] font-semibold transition-opacity hover:opacity-80",
                                ACTIVITY_BADGE[badgeStatus]
                              )}
                            >
                              {badgeCount} {ACTIVITY_LABEL[badgeStatus]}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        {a.partner_id && partnerLabel ? (
                          <button
                            onClick={() => router.push(profilePath({ id: a.partner_id!, name: partnerLabel, role: "partner" }))}
                            className="inline-flex cursor-pointer items-center rounded-md bg-brand-50 px-2 py-0.5 text-[11.5px] font-medium text-brand-700 ring-1 ring-inset ring-brand-600/15 hover:bg-brand-100/70"
                          >
                            {partnerLabel}
                          </button>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11.5px] font-medium text-slate-600">
                            Direct · Admin
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-right whitespace-nowrap">
                        <span className={cn("tnum text-[13px] font-semibold", a.balance < 0 ? "text-rose-600" : a.balance > 0 ? "text-slate-900" : "text-slate-500")}>
                          <Money amount={a.balance} />
                        </span>
                        {a.held > 0 && (
                          <p className="tnum text-[11px] text-amber-700">
                            Held <Money amount={a.held} />
                          </p>
                        )}
                        {a.credit_limit > 0 && <p className="text-[11px] text-slate-400">limit <Money amount={a.credit_limit} /></p>}
                      </td>
                      <td className="px-3 py-3.5 text-right whitespace-nowrap">
                        <span className="tnum text-[12.5px] text-slate-600">
                          {stats.volume[a.id] ? <Money amount={stats.volume[a.id]} /> : "—"}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset",
                              a.is_active
                                ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                                : "bg-rose-50 text-rose-700 ring-rose-600/20"
                            )}
                          >
                            <span className={cn("h-1.5 w-1.5 rounded-full", a.is_active ? "bg-emerald-500" : "bg-rose-500")} />
                            {a.is_active ? "Active" : "Blocked"}
                          </span>
                          {a.upstream_member_id ? (
                            isAdmin ? (
                              <button
                                type="button"
                                onClick={() => setUpstreamTarget(a)}
                                title="View upstream panel response"
                                className="cursor-pointer font-mono text-[10.5px] font-medium text-emerald-700 underline decoration-emerald-600/40 underline-offset-2 hover:text-emerald-800"
                              >
                                Panel #{a.upstream_member_id}
                              </button>
                            ) : (
                              <span className="font-mono text-[10.5px] font-medium text-emerald-700">
                                Panel #{a.upstream_member_id}
                              </span>
                            )
                          ) : canUpdateUsers && (a.kyc_status ?? "verified") === "verified" ? (
                            <button
                              type="button"
                              onClick={() => handleSyncUpstream(a)}
                              disabled={syncingId === a.id}
                              title={a.upstream_sync_error || "Not synced to upstream panel — click to retry"}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10.5px] font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20 transition-colors hover:bg-amber-100 disabled:opacity-60"
                            >
                              {syncingId === a.id ? "Syncing…" : "Retry panel sync"}
                            </button>
                          ) : null}
                          {a.kyc_status && a.kyc_status !== "verified" && (
                            <span className={cn("text-[10.5px] font-semibold", a.kyc_status === "rejected" ? "text-rose-600" : "text-amber-600")}>
                              KYC {a.kyc_status}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap text-[12px] text-slate-500">{formatDate(a.created_at)}</td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          {canManageBalance && (
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={<Icon.Plus width={13} height={13} />}
                              onClick={() => {
                                setMoneyDir("add");
                                setMoneyTarget(a);
                              }}
                            >
                              Balance
                            </Button>
                          )}
                          <Menu items={rowMenu(a)} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination {...pg} onChange={pg.setPage} unit="agents" />
      </Card>

      {canManageBalance && <MoneyDrawer open={moneyTarget !== null} onClose={() => setMoneyTarget(null)} account={moneyTarget} initialDirection={moneyDir} />}
      {canUpdateUsers && <EditAccountDrawer open={editTarget !== null} onClose={() => setEditTarget(null)} account={editTarget} currentUser={user} />}
      {canCreateUsers && <CreateAccountDrawer open={createOpen} onClose={() => setCreateOpen(false)} currentUser={user} defaultRole="agent" lockRole />}
      <UserRatesModal target={ratesTarget} onClose={() => setRatesTarget(null)} canEdit={canManageBalance || canUpdateUsers} />
      {isAdmin && (
        <UserUpstreamModal
          target={upstreamTarget}
          onClose={() => setUpstreamTarget(null)}
          onRetrySync={handleSyncUpstream}
          retrying={upstreamTarget !== null && syncingId === upstreamTarget.id}
        />
      )}
      <ConfirmModal
        open={kycConfirm !== null}
        onClose={() => setKycConfirm(null)}
        title={kycConfirm?.status === "verified" ? "Verify KYC" : "Mark KYC pending"}
        description={
          kycConfirm
            ? kycConfirm.status === "verified"
              ? `Approve and verify KYC for ${kycConfirm.user.name}?`
              : `Reset ${kycConfirm.user.name}'s KYC status back to pending?`
            : ""
        }
        confirmLabel={kycConfirm?.status === "verified" ? "Confirm verify" : "Confirm"}
        tone={kycConfirm?.status === "verified" ? "primary" : "warning"}
        loading={kycConfirm !== null && pendingId === kycConfirm.user.id}
        onConfirm={async () => {
          if (!kycConfirm) return;
          const { user: targetUser, status } = kycConfirm;
          setKycConfirm(null);
          await toggleKyc(targetUser, status);
        }}
      />
      <UserActivityModal
        target={activityTarget?.user ?? null}
        status={activityTarget?.status}
        transactions={txns}
        onClose={() => setActivityTarget(null)}
      />
      {canDeleteUsers && (
        <DeleteAccountModal target={deleteTarget} onClose={() => setDeleteTarget(null)} />
      )}
      {isAdmin && (
        <SetPasswordModal user={passwordTarget} onClose={() => setPasswordTarget(null)} />
      )}
    </>
  );
}
