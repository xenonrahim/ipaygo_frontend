"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import { startImpersonation } from "@/store/authSlice";
import {
  useBulkDeleteUsersMutation,
  useGetTransactionsQuery,
  useGetUsersQuery,
  useImpersonateMutation,
  useReviewKYCMutation,
  useUpdateUserStatusMutation,
} from "@/store/apiSlice";
const MoneyDrawer = dynamic(() => import("../directory/MoneyDrawer").then((m) => m.MoneyDrawer), { ssr: false });
const EditAccountDrawer = dynamic(() => import("../directory/EditAccountDrawer").then((m) => m.EditAccountDrawer), { ssr: false });
const CreateAccountDrawer = dynamic(() => import("../directory/CreateAccountDrawer").then((m) => m.CreateAccountDrawer), { ssr: false });
const DeleteAccountModal = dynamic(() => import("../directory/DeleteAccountModal").then((m) => m.DeleteAccountModal), { ssr: false });
const UserRatesModal = dynamic(() => import("@/components/ui/UserRatesModal").then((m) => m.UserRatesModal), { ssr: false });
const AssignAgentsModal = dynamic(() => import("@/components/ui/AssignAgentsModal").then((m) => m.AssignAgentsModal), { ssr: false });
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
import type { User } from "@/store/authSlice";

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

export default function MerchantsPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, has, canCreateUsers, canUpdateUsers, canDeleteUsers } = usePermissions();
  const canReadTxns = has("transactions:read");
  const canManageBalance = useAppSelector((st) => st.auth.permissions.includes("balance:manage"));
  const isAdmin = user?.role === "admin";

  const [query, setQuery] = useState("");
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [balanceF, setBalanceF] = useState<BalanceFilter>("all");
  const [activityF, setActivityF] = useState<ActivityFilter>("");
  const [sortKey, setSortKey] = useState<SortKey>("balance");
  const [impId, setImpId] = useState<number | null>(null);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [moneyTarget, setMoneyTarget] = useState<User | null>(null);
  const [moneyDir, setMoneyDir] = useState<"add" | "withdraw">("add");
  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [ratesTarget, setRatesTarget] = useState<User | null>(null);
  const [assignTarget, setAssignTarget] = useState<User | null>(null);
  const [kycConfirm, setKycConfirm] = useState<{
    user: User;
    status: "verified" | "pending";
  } | null>(null);
  const [activityTarget, setActivityTarget] = useState<{ user: User; status: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [passwordTarget, setPasswordTarget] = useState<User | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const { data, isLoading, refetch } = useGetUsersQuery({ role: "merchant" });
  const { data: txnData } = useGetTransactionsQuery({ limit: 500 }, { skip: !canReadTxns });
  const [impersonate] = useImpersonateMutation();
  const [updateStatus] = useUpdateUserStatusMutation();
  const [reviewKYC] = useReviewKYCMutation();
  const [bulkDeleteUsers, { isLoading: isBulkDeleting }] = useBulkDeleteUsersMutation();

  const all = useMemo(() => data?.users ?? [], [data]);
  const txns = useMemo(() => txnData?.transactions ?? [], [txnData]);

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

  const merchants = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = all.filter((m) => {
      if (statusTab === "active" && !m.is_active) return false;
      if (statusTab === "disabled" && m.is_active) return false;
      if (balanceF === "credit" && m.balance <= 0) return false;
      if (balanceF === "zero" && m.balance !== 0) return false;
      if (balanceF === "overdue" && m.balance >= 0) return false;
      if (activityF && (stats.byStatus[m.id]?.[activityF] ?? 0) <= 0) return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.email.toLowerCase().includes(q)) return false;
      return true;
    });
    list = [...list].sort((a, b) => {
      switch (sortKey) {
        case "name": return a.name.localeCompare(b.name);
        case "joined": return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        case "pending": return (stats.byStatus[b.id]?.["pending"] ?? 0) - (stats.byStatus[a.id]?.["pending"] ?? 0);
        default: return b.balance - a.balance;
      }
    });
    return list;
  }, [all, query, statusTab, balanceF, activityF, sortKey, stats]);

  const pg = usePagination(merchants, 8);

  const selectablePageIds = useMemo(
    () => pg.slice.filter((m) => m.id !== user?.id).map((m) => m.id),
    [pg.slice, user?.id]
  );
  const selectableMatchingIds = useMemo(
    () => merchants.filter((m) => m.id !== user?.id).map((m) => m.id),
    [merchants, user?.id]
  );
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allPageSelected =
    selectablePageIds.length > 0 && selectablePageIds.every((id) => selectedSet.has(id));

  const toggleSelectOne = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };
  const toggleSelectPage = () => {
    if (allPageSelected) {
      const pageSet = new Set(selectablePageIds);
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...selectablePageIds])));
    }
  };
  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    try {
      const res = await bulkDeleteUsers(selectedIds).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: `${res.deleted} merchant${res.deleted === 1 ? "" : "s"} deleted`,
          body: res.skipped > 0 ? `${res.skipped} skipped.` : "Selected accounts have been permanently removed.",
        })
      );
      setSelectedIds([]);
      setBulkDeleteOpen(false);
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(
        pushToast({
          tone: "danger",
          title: "Bulk delete failed",
          body: e?.data?.error ?? "Could not delete selected merchants.",
        })
      );
    }
  };

  const ms = roleStyle("merchant");
  const active = all.filter((m) => m.is_active).length;
  const overdue = all.filter((m) => m.balance < 0).length;
  const totalBalance = all.reduce((s, m) => s + m.balance, 0);
  const pendingTotal = all.reduce((sum, m) => sum + countOf(m.id, "pending"), 0);
  const filtersOn = statusTab !== "all" || balanceF !== "all" || activityF !== "" || query.trim() !== "";

  const loginAs = async (m: User) => {
    setImpId(m.id);
    try {
      const session = await impersonate(m.id).unwrap();
      dispatch(startImpersonation(session));
      dispatch(pushToast({ tone: "info", title: `Signed in as ${m.name}`, body: "Viewing the console as this merchant." }));
      router.push("/overview");
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Could not sign in", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setImpId(null);
    }
  };

  const toggleStatus = async (m: User) => {
    const next = !m.is_active;
    setPendingId(m.id);
    try {
      await updateStatus({ id: m.id, is_active: next }).unwrap();
      dispatch(pushToast({ tone: next ? "success" : "warning", title: next ? "Merchant enabled" : "Merchant blocked", body: `${m.name} ${next ? "can sign in again." : "can no longer sign in."}` }));
      dispatch(notify({ tone: next ? "success" : "warning", title: next ? `${m.name} enabled` : `${m.name} blocked` }));
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Update failed", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setPendingId(null);
    }
  };

  const toggleKyc = async (m: User, status: "verified" | "pending") => {
    setPendingId(m.id);
    try {
      await reviewKYC({ id: m.id, status }).unwrap();
      dispatch(pushToast({ tone: status === "verified" ? "success" : "info", title: status === "verified" ? "KYC verified" : "KYC set to pending", body: `${m.name} KYC updated.` }));
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "KYC update failed", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setPendingId(null);
    }
  };

  const rowMenu = (m: User): (MenuItem | "divider")[] => {
    const items: (MenuItem | "divider")[] = [
      { label: "View profile", icon: <Icon.Eye width={14} height={14} />, onClick: () => router.push(profilePath(m)) },
      { label: "Transactions", icon: <Icon.Receipt width={14} height={14} />, onClick: () => setActivityTarget({ user: m, status: "all" }) },
      { label: "MFS & charge rates", icon: <Icon.Chart width={14} height={14} />, onClick: () => setRatesTarget(m) },
    ];
    if (canManageBalance) {
      items.push({ label: "Withdraw", icon: <Icon.ArrowDown width={14} height={14} />, onClick: () => { setMoneyDir("withdraw"); setMoneyTarget(m); } });
    }
    if (canUpdateUsers) {
      items.push({ label: "Assign agents / partners", icon: <Icon.Users width={14} height={14} />, onClick: () => setAssignTarget(m) });
      items.push({ label: "Edit profile", icon: <Icon.Edit width={14} height={14} />, onClick: () => setEditTarget(m) });
    }
    if (isAdmin) {
      items.push({ label: "Change password", icon: <Icon.Lock width={14} height={14} />, onClick: () => setPasswordTarget(m) });
    }
    if (isAdmin) {
      items.push({
        label: m.kyc_status === "verified" ? "Mark KYC pending" : "Verify KYC",
        icon: <Icon.Shield width={14} height={14} />,
        onClick: () =>
          setKycConfirm({
            user: m,
            status: m.kyc_status === "verified" ? "pending" : "verified",
          }),
        disabled: pendingId === m.id,
      });
    }
    if (isAdmin && m.is_active) {
      items.push({ label: "Login as", icon: <Icon.Logout width={14} height={14} />, onClick: () => loginAs(m), disabled: impId === m.id });
    }
    if (canUpdateUsers) {
      items.push("divider", {
        label: m.is_active ? "Block account" : "Unblock account",
        icon: <Icon.Power width={14} height={14} />,
        tone: m.is_active ? "danger" : "default",
        onClick: () => toggleStatus(m),
        disabled: pendingId === m.id,
      });
    }
    if (canDeleteUsers && m.id !== user?.id) {
      if (!canUpdateUsers) items.push("divider");
      items.push({
        label: "Delete permanently",
        icon: <Icon.X width={14} height={14} />,
        tone: "danger",
        onClick: () => setDeleteTarget(m),
      });
    }
    return items;
  };

  if (!user) return null;

  return (
    <>
      <PageHeader
        title="Merchants"
        description="Merchant accounts on the gateway — balances they hold, funds reserved and pending activity."
        icon={<Icon.Store width={20} height={20} />}
        action={
          canCreateUsers ? (
            <Button variant="primary" icon={<Icon.Plus width={16} height={16} />} onClick={() => setCreateOpen(true)}>
              Create merchant
            </Button>
          ) : undefined
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="p-5"><Skeleton className="h-3.5 w-24" /><Skeleton className="mt-3 h-7 w-16" /></Card>
          ))
        ) : (
          <>
            <StatCard label="Total merchants" value={all.length} icon={<Icon.Store width={18} height={18} />} tone="amber" footnote={`${active} active · ${all.length - active} disabled`} />
            <StatCard label="Combined balance" value={<Money amount={totalBalance} />} icon={<Icon.Card width={18} height={18} />} tone="emerald" footnote="across all merchants" />
            <StatCard label="Overdue accounts" value={overdue} icon={<Icon.Alert width={18} height={18} />} tone={overdue > 0 ? "amber" : "brand"} footnote="negative balance" />
            <StatCard label="Pending requests" value={pendingTotal} icon={<Icon.Receipt width={18} height={18} />} tone="violet" footnote="awaiting review" />
          </>
        )}
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-line-soft p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-sunken p-1">
            {STATUS_TABS.map((t) => (
              <button key={t.value} onClick={() => setStatusTab(t.value)}
                className={cn("cursor-pointer rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-all duration-150",
                  statusTab === t.value ? "bg-white text-slate-900 shadow-card" : "text-slate-500 hover:text-slate-800")}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-1 sm:flex-wrap sm:items-center lg:justify-end">
            <Select value={activityF} onChange={(e) => setActivityF(e.target.value as ActivityFilter)} className="w-full sm:w-[160px]">
              <option value="">All activity</option>
              <option value="pending">Has pending</option>
              <option value="completed">Has completed</option>
              <option value="failed">Has rejected</option>
              <option value="reversed">Has reversed</option>
            </Select>
            <Select value={balanceF} onChange={(e) => setBalanceF(e.target.value as BalanceFilter)} className="w-full sm:w-[150px]">
              <option value="all">All balances</option>
              <option value="credit">In credit (+)</option>
              <option value="zero">Zero balance</option>
              <option value="overdue">Overdue (−)</option>
            </Select>
            <Select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)} className="w-full sm:w-[150px]">
              <option value="balance">Sort: Balance</option>
              <option value="pending">Sort: Pending</option>
              <option value="name">Sort: Name</option>
              <option value="joined">Sort: Newest</option>
            </Select>
            <div className="relative w-full sm:flex-1 lg:w-[220px] lg:flex-none">
              <Icon.Search width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input type="search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search merchants…" aria-label="Search merchants"
                className="h-9.5 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all duration-150 hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none" />
            </div>
          </div>
        </div>

        {canDeleteUsers && selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-200 bg-rose-50 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-3 text-[12.5px] font-medium text-rose-800">
              <span>{selectedIds.length} selected</span>
              {selectableMatchingIds.length > selectedIds.length && (
                <button
                  type="button"
                  onClick={() => setSelectedIds(selectableMatchingIds)}
                  className="cursor-pointer underline decoration-rose-400 underline-offset-2 hover:text-rose-950"
                >
                  Select all {selectableMatchingIds.length} matching
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="cursor-pointer text-rose-600 hover:text-rose-900"
              >
                Clear
              </button>
            </div>
            <Button
              variant="danger"
              size="sm"
              icon={<Icon.X width={14} height={14} />}
              onClick={() => setBulkDeleteOpen(true)}
            >
              Delete selected ({selectedIds.length})
            </Button>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3 p-5">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : merchants.length === 0 ? (
          <EmptyState
            icon={<Icon.Store width={20} height={20} />}
            title={filtersOn ? "No matching merchants" : "No merchants yet"}
            body={filtersOn ? "Try different filters or clear the search." : "Create a merchant account to see it here."}
            action={
              filtersOn ? (
                <Button onClick={() => { setQuery(""); setStatusTab("all"); setBalanceF("all"); setActivityF(""); }}>Clear filters</Button>
              ) : canCreateUsers ? (
                <Button variant="primary" onClick={() => setCreateOpen(true)}>Create merchant</Button>
              ) : undefined
            }
          />
        ) : (
          <div className="h-scroll overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  {canDeleteUsers && (
                    <th className="w-10 px-4 py-2.5">
                      <input
                        type="checkbox"
                        checked={allPageSelected}
                        onChange={toggleSelectPage}
                        aria-label="Select all merchants on this page"
                        className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-rose-600"
                      />
                    </th>
                  )}
                  <th className="px-4 py-2.5">Merchant</th>
                  <th className="whitespace-nowrap px-4 py-2.5 text-right">Balance</th>
                  <th className="whitespace-nowrap px-4 py-2.5 text-right">Total Deposit</th>
                  <th className="whitespace-nowrap px-4 py-2.5 text-right">Total Withdraw</th>
                  <th className="whitespace-nowrap px-4 py-2.5">Status</th>
                  <th className="whitespace-nowrap px-4 py-2.5">Joined</th>
                  <th className="whitespace-nowrap px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {pg.slice.map((m) => {
                  const badgeStatus = (activityF || "pending") as Exclude<ActivityFilter, "">;
                  const badgeCount = countOf(m.id, badgeStatus);
                  return (
                    <tr key={m.id} className={cn("transition-colors hover:bg-slate-50/70", selectedSet.has(m.id) && "bg-rose-50/50")}>
                      {canDeleteUsers && (
                        <td className="w-10 px-4 py-2.5">
                          <input
                            type="checkbox"
                            disabled={m.id === user?.id}
                            checked={selectedSet.has(m.id)}
                            onChange={() => toggleSelectOne(m.id)}
                            aria-label={`Select ${m.name}`}
                            className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                          />
                        </td>
                      )}
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-3">
                          <button onClick={() => router.push(profilePath(m))} className="flex cursor-pointer items-center gap-3 text-left">
                            <Avatar name={m.name} size="sm" color={ms.avatar} />
                            <div className="min-w-0">
                              <p className="truncate text-[13.5px] font-medium text-slate-900 hover:text-brand-700">
                                {m.name}
                              </p>
                              <p className="truncate text-[12px] text-slate-500">{m.email}</p>
                            </div>
                          </button>
                          {badgeCount > 0 && (
                            <button
                              type="button"
                              onClick={() => setActivityTarget({ user: m, status: badgeStatus })}
                              className={cn(
                                "shrink-0 cursor-pointer rounded-full px-2 py-0.5 text-[10.5px] font-semibold transition-opacity hover:opacity-80",
                                ACTIVITY_BADGE[badgeStatus]
                              )}
                            >
                              {badgeCount} {ACTIVITY_LABEL[badgeStatus]}
                            </button>
                          )}
                          {(m.assigned_agent_count ?? 0) > 0 && (
                            <button
                              type="button"
                              onClick={() => setAssignTarget(m)}
                              className="shrink-0 cursor-pointer rounded-full bg-indigo-50 px-2 py-0.5 text-[10.5px] font-semibold text-indigo-700 transition-opacity hover:opacity-80"
                            >
                              {m.assigned_agent_count} assigned
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <div className="inline-flex items-center justify-end gap-2.5">
                          <div className="text-right">
                            <span className={cn("tnum whitespace-nowrap text-[13px] font-semibold", m.balance < 0 ? "text-rose-600" : m.balance > 0 ? "text-slate-900" : "text-slate-400")}><Money amount={m.balance} /></span>
                            {m.credit_limit > 0 && <p className="whitespace-nowrap text-[10.5px] text-slate-400">limit <Money amount={m.credit_limit} /></p>}
                          </div>
                          {canManageBalance && (
                            <button
                              type="button"
                              onClick={() => { setMoneyDir("add"); setMoneyTarget(m); }}
                              title={`Add balance to ${m.name}`}
                              className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-2.5 text-[11.5px] font-medium text-emerald-700 transition-colors hover:border-emerald-300 hover:bg-emerald-100"
                            >
                              <Icon.Plus width={12} height={12} />
                              <span>Add</span>
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <span className={cn("tnum text-[12.5px] font-medium", (m.total_deposit ?? 0) > 0 ? "text-emerald-700" : "text-slate-300")}>
                          {(m.total_deposit ?? 0) > 0 ? <Money amount={m.total_deposit ?? 0} /> : "—"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        <span className={cn("tnum text-[12.5px] font-medium", (m.total_withdraw ?? 0) > 0 ? "text-amber-700" : "text-slate-300")}>
                          {(m.total_withdraw ?? 0) > 0 ? <Money amount={m.total_withdraw ?? 0} /> : "—"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <span className={cn("inline-flex items-center gap-1.5 text-[12.5px] font-medium", m.is_active ? "text-emerald-700" : "text-rose-600")}>
                          <span className={cn("h-1.5 w-1.5 rounded-full", m.is_active ? "bg-emerald-500" : "bg-rose-500")} />
                          {m.is_active ? "Active" : "Blocked"}
                        </span>
                        {m.kyc_status && m.kyc_status !== "verified" && (
                          <p className={cn("mt-0.5 text-[10.5px] font-semibold", m.kyc_status === "rejected" ? "text-rose-600" : "text-amber-600")}>
                            KYC {m.kyc_status}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-[12.5px] text-slate-500">{formatDate(m.created_at)}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end">
                          <Menu items={rowMenu(m)} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination {...pg} onChange={pg.setPage} unit="merchants" />
      </Card>

      {canManageBalance && <MoneyDrawer open={moneyTarget !== null} onClose={() => setMoneyTarget(null)} account={moneyTarget} initialDirection={moneyDir} />}
      {canUpdateUsers && <EditAccountDrawer open={editTarget !== null} onClose={() => setEditTarget(null)} account={editTarget} currentUser={user} />}
      {canCreateUsers && (
        <CreateAccountDrawer
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          currentUser={user}
          defaultRole="merchant"
          lockRole
          onCreated={() => {
            setQuery("");
            setStatusTab("all");
            setBalanceF("all");
            setActivityF("");
            setSortKey("joined");
            refetch();
          }}
        />
      )}
      <UserRatesModal target={ratesTarget} onClose={() => setRatesTarget(null)} canEdit={canManageBalance || canUpdateUsers} />
      <AssignAgentsModal merchant={assignTarget} onClose={() => setAssignTarget(null)} />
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
        <DeleteAccountModal
          target={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleted={(victim) => setSelectedIds((prev) => prev.filter((id) => id !== victim.id))}
        />
      )}
      {canDeleteUsers && (
        <ConfirmModal
          open={bulkDeleteOpen}
          onClose={() => setBulkDeleteOpen(false)}
          title={`Delete ${selectedIds.length} merchant${selectedIds.length === 1 ? "" : "s"} permanently`}
          description={`Permanently delete ${selectedIds.length} selected merchant account${selectedIds.length === 1 ? "" : "s"}? This removes their accounts, MFS channels, transactions, notifications, and API keys and cannot be undone.`}
          confirmLabel={`Delete ${selectedIds.length} permanently`}
          tone="danger"
          loading={isBulkDeleting}
          onConfirm={handleBulkDelete}
        />
      )}
      {isAdmin && (
        <SetPasswordModal user={passwordTarget} onClose={() => setPasswordTarget(null)} />
      )}
    </>
  );
}
