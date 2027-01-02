"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useAppDispatch, useAppSelector, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import {
  useApproveTransactionMutation,
  useBulkRejectTransactionsMutation,
  useDeleteDraftMutation,
  useGetEnvironmentQuery,
  useGetTransactionsQuery,
  useGetUserQuery,
  useRejectTransactionMutation,
  useReverifyTransactionMutation,
  useRetryTransactionMutation,
  useReverseTransactionMutation,
  useSubmitDraftMutation,
  useUpdateDraftMutation,
  useUpdateTransactionTrxIdMutation,
  type BalanceTransaction,
  type TxnKind,
  type TxnStatus,
} from "@/store/apiSlice";
const RequestDrawer = dynamic(() => import("./RequestDrawer").then((m) => m.RequestDrawer), { ssr: false });
const AddMoneyDrawer = dynamic(() => import("./AddMoneyDrawer").then((m) => m.AddMoneyDrawer), { ssr: false });
const TransactionDetailsDrawer = dynamic(() => import("./TransactionDetailsDrawer").then((m) => m.TransactionDetailsDrawer), { ssr: false });
import { Drawer } from "@/components/ui/Drawer";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Icon } from "@/components/ui/Icons";
import { Menu, type MenuItem } from "@/components/ui/Menu";
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { Pagination, usePagination } from "@/components/ui/Pagination";
import { cn, formatDate, formatTime, mfsTypeLabel, roleStyle, timeAgo } from "@/lib/cn";

const KIND_LABEL: Record<TxnKind, string> = {
  deposit: "Deposit",
  withdrawal: "Withdrawal",
  adjustment: "Adjustment",
  transfer: "Transfer",
  reversal: "Reversal",
};

type StatusStyle = { cls: string; dot: string; label: string };

const STATUS_STYLE: Record<TxnStatus, StatusStyle> = {
  draft: { cls: "bg-slate-50 text-slate-600 ring-slate-400/20", dot: "bg-slate-300", label: "Draft" },
  pending: { cls: "bg-amber-50 text-amber-700 ring-amber-600/15", dot: "bg-amber-500", label: "Pending" },
  processing: { cls: "bg-sky-50 text-sky-700 ring-sky-600/15", dot: "bg-sky-500", label: "Processing" },
  completed: { cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/15", dot: "bg-emerald-500", label: "Completed" },
  failed: { cls: "bg-rose-50 text-rose-700 ring-rose-600/15", dot: "bg-rose-500", label: "Rejected" },
  cancelled: { cls: "bg-slate-100 text-slate-500 ring-slate-500/15", dot: "bg-slate-400", label: "Cancelled" },
  reversed: { cls: "bg-slate-100 text-slate-600 ring-slate-500/15", dot: "bg-slate-400", label: "Reversed" },
};

const UNKNOWN_STATUS: StatusStyle = {
  cls: "bg-slate-100 text-slate-600 ring-slate-500/15",
  dot: "bg-slate-400",
  label: "Unknown",
};

type StatusTabValue = TxnStatus | "" | "live";
type KindFilter = TxnKind | "settlement" | "settlement_deposit" | "settlement_withdraw" | "";

const isSettlementTxn = (t: BalanceTransaction) => Boolean(t.note?.startsWith("Settlement"));

const FILTER_CACHE_KEY = "ng_transactions_filters_v1";

const STATUS_TABS: { value: StatusTabValue; label: string }[] = [
  { value: "", label: "All" },
  { value: "draft", label: "Drafts" },
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "completed", label: "Completed" },
  { value: "failed", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
  { value: "reversed", label: "Reversed" },
  { value: "live", label: "Live" },
];

const ROLE_TABS: { value: string; label: string }[] = [
  { value: "", label: "All Roles" },
  { value: "merchant", label: "Merchant" },
  { value: "partner", label: "Partner" },
  { value: "agent", label: "Agent" },
  { value: "admin", label: "Admin" },
];

export default function TransactionsPage() {
  const dispatch = useAppDispatch();
  const { user, has } = usePermissions();
  const isAdmin = user?.role === "admin";
  const isAgent = user?.role === "agent";
  const canRead = has("transactions:read");
  const canReview = has("transactions:approve");
  const canCreate = has("transactions:create") && !isAdmin;

  // Filters (persisted to localStorage so the last selected filter stays active)
  const [statusF, setStatusF] = useState<StatusTabValue>("");
  const [kind, setKind] = useState<KindFilter>("");
  const [txnType, setTxnType] = useState<"credit" | "debit" | "">("");
  const [roleF, setRoleF] = useState("");
  const [methodF, setMethodF] = useState("");
  const [accountF, setAccountF] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [cacheReady, setCacheReady] = useState(false);
  const [detailsTarget, setDetailsTarget] = useState<BalanceTransaction | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const raw = localStorage.getItem(FILTER_CACHE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as Partial<{
            statusF: StatusTabValue;
            kind: KindFilter;
            txnType: "credit" | "debit" | "";
            roleF: string;
            methodF: string;
            accountF: string;
            dateFrom: string;
            dateTo: string;
            query: string;
            filtersOpen: boolean;
          }>;
          if (saved.statusF !== undefined) setStatusF(saved.statusF);
          if (saved.kind !== undefined) setKind(saved.kind);
          if (saved.txnType !== undefined) setTxnType(saved.txnType);
          if (saved.roleF !== undefined) setRoleF(saved.roleF);
          if (saved.methodF !== undefined) setMethodF(saved.methodF);
          if (saved.accountF !== undefined) setAccountF(saved.accountF);
          if (saved.dateFrom !== undefined) setDateFrom(saved.dateFrom);
          if (saved.dateTo !== undefined) setDateTo(saved.dateTo);
          if (saved.query !== undefined) {
            setQuery(saved.query);
            setDebouncedQuery(saved.query.trim());
          }
          if (saved.filtersOpen !== undefined) setFiltersOpen(saved.filtersOpen);
        }
      } catch {
        // ignore corrupted cache
      } finally {
        setCacheReady(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!cacheReady) return;
    try {
      localStorage.setItem(
        FILTER_CACHE_KEY,
        JSON.stringify({
          statusF,
          kind,
          txnType,
          roleF,
          methodF,
          accountF,
          dateFrom,
          dateTo,
          query,
          filtersOpen,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [cacheReady, statusF, kind, txnType, roleF, methodF, accountF, dateFrom, dateTo, query, filtersOpen]);

  const { data, isLoading, isError, refetch } = useGetTransactionsQuery(
    {
      limit: 200,
      ...(debouncedQuery ? { q: debouncedQuery } : {}),
    },
    { skip: !canRead }
  );

  const sessionToken = useAppSelector((s) => s.auth.token);

  // Event-driven WebSocket stream (zero periodic DB polling)
  useEffect(() => {
    if (!canRead || !sessionToken) return;
    const apiBase =
      process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8080";
    const wsUrl = apiBase.replace(/^http/, "ws") + "/api/ws/transactions";

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let closedByUser = false;
    let hasOpened = false;

    const connect = () => {
      try {
        // Browsers cannot send an Authorization header on WebSockets, so the
        // session token travels as the subprotocol (kept out of URLs and logs).
        ws = new WebSocket(wsUrl, ["bearer", sessionToken]);
        ws.onopen = () => {
          if (hasOpened) {
            refetch();
          }
          hasOpened = true;
        };
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data) as { type?: string };
            if (msg.type === "txn_updated") {
              refetch();
            }
          } catch {
            // ignore malformed frames
          }
        };
        ws.onclose = () => {
          if (!closedByUser) {
            reconnectTimer = setTimeout(connect, 3000);
          }
        };
      } catch {
        reconnectTimer = setTimeout(connect, 3000);
      }
    };

    connect();

    return () => {
      closedByUser = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [canRead, refetch, sessionToken]);

  const advancedFilterCount = [
    kind,
    txnType,
    roleF,
    methodF,
    accountF,
    dateFrom,
    dateTo,
  ].filter(Boolean).length;

  const [requestOpen, setRequestOpen] = useState(false);
  const [addMoneyOpen, setAddMoneyOpen] = useState(false);
  const [approveTarget, setApproveTarget] = useState<BalanceTransaction | null>(null);
  const [approveNote, setApproveNote] = useState("");
  const [approveFromNumber, setApproveFromNumber] = useState("");
  const [approveTrxId, setApproveTrxId] = useState("");
  const [rejectTarget, setRejectTarget] = useState<BalanceTransaction | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [editTrxTarget, setEditTrxTarget] = useState<BalanceTransaction | null>(null);
  const [editTrxValue, setEditTrxValue] = useState("");
  const { data: envData } = useGetEnvironmentQuery();
  const trxEditEnabled = envData?.environment?.trxEditEnabled ?? true;
  const trxEditDelayMinutes = envData?.environment?.trxEditDelayMinutes ?? 10;
  const reviewUserTarget = approveTarget ?? rejectTarget;
  const { data: reviewUserData, isFetching: loadingReviewUser } = useGetUserQuery(
    reviewUserTarget?.user_id ?? 0,
    { skip: !reviewUserTarget || !canReview }
  );
  const reviewUser = reviewUserData?.user;
  const [editDraftTarget, setEditDraftTarget] = useState<BalanceTransaction | null>(null);
  const [draftAmount, setDraftAmount] = useState("");
  const [draftMethod, setDraftMethod] = useState("");
  const [draftMfsNumber, setDraftMfsNumber] = useState("");
  const [draftNote, setDraftNote] = useState("");
  const [deleteDraftTarget, setDeleteDraftTarget] = useState<BalanceTransaction | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkRejectOpen, setBulkRejectOpen] = useState(false);
  const [bulkRejectReason, setBulkRejectReason] = useState("");
  const [copiedTrxId, setCopiedTrxId] = useState<number | null>(null);

  const copyTrxId = async (txnId: number, trxId: string) => {
    try {
      await navigator.clipboard?.writeText(trxId);
      setCopiedTrxId(txnId);
      dispatch(pushToast({ tone: "success", title: "TrxID copied", body: trxId }));
      setTimeout(() => setCopiedTrxId((prev) => (prev === txnId ? null : prev)), 1500);
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Copy failed", body: "Clipboard permission denied." }));
    }
  };

  const [approve] = useApproveTransactionMutation();
  const [reject] = useRejectTransactionMutation();
  const [bulkReject, { isLoading: bulkRejecting }] = useBulkRejectTransactionsMutation();
  const [reverify] = useReverifyTransactionMutation();
  const [retryTxn] = useRetryTransactionMutation();
  const [updateTrxId, { isLoading: updatingTrxId }] = useUpdateTransactionTrxIdMutation();
  const [reverse] = useReverseTransactionMutation();
  const [submitDraft] = useSubmitDraftMutation();
  const [updateDraft, { isLoading: savingDraft }] = useUpdateDraftMutation();
  const [deleteDraft] = useDeleteDraftMutation();

  const canManageDrafts = canReview || has("transactions:create");

  const all = useMemo(() => data?.transactions ?? [], [data]);

  // Unique accounts and methods present in the ledger for filter dropdowns
  const accountOptions = useMemo(() => {
    const map = new Map<number, { id: number; name: string; role: string }>();
    for (const t of all) {
      if (!map.has(t.user_id)) {
        map.set(t.user_id, { id: t.user_id, name: t.user_name, role: t.user_role });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [all]);

  const methodOptions = useMemo(() => {
    const set = new Set<string>();
    for (const t of all) {
      if (t.method) set.add(t.method.toLowerCase());
    }
    return Array.from(set).sort();
  }, [all]);

  const pendingCount = useMemo(
    () => all.filter((t) => t.status === "pending").length,
    [all]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const fromMs = dateFrom ? new Date(dateFrom + "T00:00:00").getTime() : null;
    const toMs = dateTo ? new Date(dateTo + "T23:59:59.999").getTime() : null;

    return all.filter((t) => {
      if (statusF && statusF !== "live" && t.status !== statusF) return false;
      if (kind === "settlement") {
        if (!isSettlementTxn(t)) return false;
      } else if (kind === "settlement_deposit") {
        if (!isSettlementTxn(t) || t.kind !== "deposit") return false;
      } else if (kind === "settlement_withdraw") {
        if (!isSettlementTxn(t) || t.kind !== "withdrawal") return false;
      } else if (kind && t.kind !== kind) {
        return false;
      }
      if (txnType && t.type !== txnType) return false;
      if (roleF && t.user_role !== roleF) return false;
      if (methodF && t.method.toLowerCase() !== methodF) return false;
      if (accountF && String(t.user_id) !== accountF) return false;
      if (fromMs !== null && new Date(t.created_at).getTime() < fromMs) return false;
      if (toMs !== null && new Date(t.created_at).getTime() > toMs) return false;
      if (
        q &&
        !t.user_name.toLowerCase().includes(q) &&
        !t.reference.toLowerCase().includes(q) &&
        !t.note.toLowerCase().includes(q) &&
        !t.method.toLowerCase().includes(q) &&
        !(t.mfs_provider && t.mfs_provider.toLowerCase().includes(q)) &&
        !(t.mfs_number && t.mfs_number.toLowerCase().includes(q)) &&
        !(t.trx_id && t.trx_id.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [all, statusF, kind, txnType, roleF, methodF, accountF, dateFrom, dateTo, query]);

  const filtersActive = Boolean(
    statusF || kind || txnType || roleF || methodF || accountF || dateFrom || dateTo || query.trim()
  );

  const clearFilters = () => {
    setStatusF("");
    setKind("");
    setTxnType("");
    setRoleF("");
    setMethodF("");
    setAccountF("");
    setDateFrom("");
    setDateTo("");
    setQuery("");
    setDebouncedQuery("");
    try {
      localStorage.removeItem(FILTER_CACHE_KEY);
    } catch {
      // ignore
    }
    refetch();
  };

  const pg = usePagination(rows, 15);

  const act = async (
    t: BalanceTransaction,
    fn: () => Promise<{ transaction: BalanceTransaction; user: { balance: number } }>,
    verb: string,
    tone: "success" | "warning" | "info"
  ) => {
    setBusyId(t.id);
    try {
      const res = await fn();
      const isOtherAccount = isAgent && t.user_id !== user?.id;
      dispatch(
        pushToast({
          tone,
          title: `${verb} · ${t.reference}`,
          body: isOtherAccount
            ? `Your balance now ৳${res.user.balance.toLocaleString()}`
            : `${t.user_name} · balance now ৳${res.user.balance.toLocaleString()}`,
        })
      );
      dispatch(
        notify({
          tone,
          title: `${verb} ${t.reference}`,
          body: isOtherAccount
            ? `৳${t.amount.toLocaleString()}`
            : `${t.user_name} · ৳${t.amount.toLocaleString()}`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(
        pushToast({
          tone: "danger",
          title: `Could not ${verb.toLowerCase()}`,
          body: e?.data?.error ?? "The gateway rejected this.",
        })
      );
    } finally {
      setBusyId(null);
    }
  };

  const submitReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const target = rejectTarget;
    const reason = rejectReason.trim();
    setRejectTarget(null);
    setRejectReason("");
    await act(
      target,
      () => reject({ id: target.id, reason: reason || undefined }).unwrap(),
      "Rejected",
      "warning"
    );
  };

  if (!canRead) {
    return (
      <>
        <PageHeader title="Transactions" icon={<Icon.Receipt width={20} height={20} />} />
        <Card>
          <EmptyState
            icon={<Icon.Shield width={20} height={20} />}
            title="No access"
            body="Your role does not have transactions:read."
          />
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Transactions"
        icon={<Icon.Receipt width={20} height={20} />}
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            {(isAdmin || user?.role === "partner") && (
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-sunken p-1">
                {ROLE_TABS.filter((r) =>
                  user?.role === "partner"
                    ? r.value === "" || r.value === "partner" || r.value === "agent"
                    : true
                ).map((r) => {
                  const active = roleF === r.value;
                  const rs = r.value ? roleStyle(r.value) : null;
                  return (
                    <button
                      key={r.label}
                      type="button"
                      onClick={() => setRoleF(r.value)}
                      className={cn(
                        "flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[12px] font-medium transition-all duration-150",
                        active
                          ? "bg-white text-slate-900 shadow-card"
                          : "text-slate-500 hover:text-slate-800"
                      )}
                    >
                      {rs && <span className={cn("h-1.5 w-1.5 rounded-full", rs.dot)} />}
                      {r.label}
                    </button>
                  );
                })}
              </div>
            )}
            {canCreate && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  icon={<Icon.Card width={16} height={16} />}
                  onClick={() => setAddMoneyOpen(true)}
                >
                  Add Money (Gateway)
                </Button>
                <Button
                  variant="primary"
                  icon={<Icon.Plus width={16} height={16} />}
                  onClick={() => setRequestOpen(true)}
                >
                  Settlement
                </Button>
              </div>
            )}
          </div>
        }
      />

      <Card>
        {/* Filter Bar */}
        <div className="border-b border-line-soft px-4 py-3">
          <div className="flex flex-col gap-2.5 2xl:flex-row 2xl:items-center 2xl:justify-between">
            <div className="flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-sunken p-1 2xl:w-auto">
              {STATUS_TABS.map((tab) => {
                const active = statusF === tab.value;
                return (
                  <button
                    key={tab.label}
                    onClick={() => setStatusF(tab.value)}
                    className={cn(
                      "flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-all duration-150",
                      active
                        ? tab.value === "live"
                          ? "bg-white text-emerald-700 shadow-card ring-1 ring-emerald-500/20"
                          : "bg-white text-slate-900 shadow-card"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    {tab.value === "live" && (
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                    )}
                    {tab.label}
                    {tab.value === "pending" && pendingCount > 0 && (
                      <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10.5px] font-semibold leading-none text-amber-700">
                        {pendingCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 2xl:shrink-0">
              <div className="relative min-w-[200px] flex-1 sm:w-[230px] sm:flex-none">
                <Icon.Search width={15} height={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search ref, TrxID, account…"
                  className="h-9 w-full rounded-lg border border-line bg-white pl-8.5 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium transition-all",
                  filtersOpen || advancedFilterCount > 0
                    ? "border-brand-300 bg-brand-50 text-brand-700"
                    : "border-line bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                )}
              >
                <Icon.Filter width={14} height={14} />
                <span>Filters</span>
                {advancedFilterCount > 0 && (
                  <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-semibold text-white">
                    {advancedFilterCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={clearFilters}
                title="Reset filters and reload transactions"
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium transition-all",
                  filtersActive
                    ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    : "border-line bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                )}
              >
                <Icon.X width={13} height={13} />
                <span>Reset</span>
              </button>

              <span className="ml-auto whitespace-nowrap rounded-md bg-slate-100 px-2 py-1 text-[11.5px] text-slate-500 2xl:ml-0.5">
                <span className="tnum font-semibold text-slate-800">{rows.length}</span> / {all.length}
              </span>
            </div>
          </div>

          {filtersOpen && (
            <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-line-soft pt-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-500">Kind</label>
                <Select value={kind} onChange={(e) => setKind(e.target.value as KindFilter)} aria-label="Kind">
                  <option value="">All kinds</option>
                  <option value="settlement">Settlement (All)</option>
                  <option value="settlement_deposit">Settlement Deposit</option>
                  <option value="settlement_withdraw">Settlement Withdraw</option>
                  <option value="deposit">Deposit</option>
                  <option value="withdrawal">Withdrawal</option>
                  <option value="adjustment">Adjustment</option>
                  <option value="reversal">Reversal</option>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-500">Type</label>
                <Select value={txnType} onChange={(e) => setTxnType(e.target.value as "credit" | "debit" | "")} aria-label="Debit or Credit">
                  <option value="">Credit &amp; Debit</option>
                  <option value="credit">Credit (+)</option>
                  <option value="debit">Debit (−)</option>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-500">Role</label>
                <Select value={roleF} onChange={(e) => setRoleF(e.target.value)} aria-label="Role">
                  <option value="">All roles</option>
                  <option value="merchant">Merchant</option>
                  <option value="partner">Partner</option>
                  <option value="agent">Agent</option>
                  <option value="admin">Admin</option>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-500">Method</label>
                <Select value={methodF} onChange={(e) => setMethodF(e.target.value)} aria-label="Method">
                  <option value="">All methods</option>
                  {methodOptions.map((m) => (
                    <option key={m} value={m}>
                      {m[0].toUpperCase() + m.slice(1)}
                    </option>
                  ))}
                </Select>
              </div>

              {!isAgent && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-500">Account</label>
                  <Select value={accountF} onChange={(e) => setAccountF(e.target.value)} aria-label="Account">
                    <option value="">All accounts</option>
                    {accountOptions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({roleStyle(a.role).label})
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-500">From date</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  aria-label="From date"
                  className="h-9 w-full rounded-lg border border-line bg-white px-2.5 text-[12.5px] text-slate-700 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-500">To date</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  aria-label="To date"
                  className="h-9 w-full rounded-lg border border-line bg-white px-2.5 text-[12.5px] text-slate-700 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : isError && !data ? (
          <EmptyState
            icon={<Icon.Alert width={20} height={20} />}
            title="Connection interrupted"
            body="Could not load transactions from the backend. Check your connection and retry."
            action={
              <Button variant="primary" onClick={() => refetch()}>
                Retry
              </Button>
            }
          />
        ) : pg.total === 0 ? (
          <EmptyState
            icon={<Icon.Receipt width={20} height={20} />}
            title={all.length === 0 ? "No transactions yet" : "No matching transactions"}
            body={
              all.length === 0
                ? isAdmin
                  ? "Deposit and withdrawal requests submitted by users will appear here for review."
                  : "Submit a deposit or withdrawal request to get started."
                : "Adjust or clear the filters to see more entries."
            }
            action={
              filtersActive ? (
                <Button onClick={clearFilters}>Clear filters</Button>
              ) : canCreate ? (
                <Button variant="primary" onClick={() => setRequestOpen(true)}>Settlement</Button>
              ) : undefined
            }
          />
        ) : (
          <>
            {canReview && selectedIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft bg-rose-50/70 px-4 py-2.5">
                <span className="text-[12.5px] font-medium text-slate-800">
                  <span className="font-semibold text-rose-700">{selectedIds.length}</span>{" "}
                  transaction{selectedIds.length === 1 ? "" : "s"} selected
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setSelectedIds([])}
                  >
                    Clear
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      setBulkRejectReason("");
                      setBulkRejectOpen(true);
                    }}
                  >
                    Reject selected ({selectedIds.length})
                  </Button>
                </div>
              </div>
            )}
            <div className="h-scroll max-h-[calc(100vh-260px)] min-h-[280px] overflow-auto">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur">
                <tr className="border-b border-line-soft text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  {canReview && (() => {
                    const rejectableIds = pg.slice
                      .filter((r) => r.status === "pending" || r.status === "processing")
                      .map((r) => r.id);
                    const allChecked =
                      rejectableIds.length > 0 &&
                      rejectableIds.every((id) => selectedIds.includes(id));
                    return (
                      <th className="w-9 py-2.5 pl-4 pr-1">
                        <input
                          type="checkbox"
                          aria-label="Select all rejectable transactions on this page"
                          disabled={rejectableIds.length === 0}
                          checked={allChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIds((prev) =>
                                Array.from(new Set([...prev, ...rejectableIds]))
                              );
                            } else {
                              setSelectedIds((prev) =>
                                prev.filter((id) => !rejectableIds.includes(id))
                              );
                            }
                          }}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500 disabled:opacity-40"
                        />
                      </th>
                    );
                  })()}
                  <th className={cn("py-2.5 pr-2.5", canReview ? "pl-2" : "pl-4")}>Reference</th>
                  {!isAgent && <th className="px-2.5 py-2.5">Account</th>}
                  <th className="px-2.5 py-2.5">Type</th>
                  <th className="px-2.5 py-2.5 text-right">Amount</th>
                  <th className="px-2.5 py-2.5 text-right">Balance</th>
                  <th className="px-2.5 py-2.5">Created</th>
                  <th className="px-2.5 py-2.5">Status</th>
                  <th className="py-2.5 pl-2.5 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {pg.slice.map((t) => {
                  const s = roleStyle(t.user_role);
                  const st = STATUS_STYLE[t.status] ?? { ...UNKNOWN_STATUS, label: t.status };
                  const dimmed = t.status === "failed" || t.status === "reversed" || t.status === "cancelled";
                  const canReverse = canReview && t.status === "completed" && t.kind !== "reversal" && !t.mirror_of;
                  const canRejectRow = t.status === "pending" || t.status === "processing";
                  const checked = selectedIds.includes(t.id);
                  return (
                    <tr key={t.id} className={cn("group transition-colors hover:bg-slate-50/80", dimmed && "opacity-70", checked && "bg-rose-50/40")}>
                      {canReview && (
                        <td className="w-9 py-2.5 pl-4 pr-1 align-top">
                          <input
                            type="checkbox"
                            aria-label={`Select ${t.reference}`}
                            disabled={!canRejectRow}
                            checked={checked}
                            title={
                              canRejectRow
                                ? `Select ${t.reference}`
                                : "Approved or finalized transactions cannot be rejected"
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedIds((prev) =>
                                  prev.includes(t.id) ? prev : [...prev, t.id]
                                );
                              } else {
                                setSelectedIds((prev) => prev.filter((id) => id !== t.id));
                              }
                            }}
                            className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-35"
                          />
                        </td>
                      )}
                      <td className={cn("py-2.5 pr-2.5 align-top", canReview ? "pl-2" : "pl-4")}>
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <span className="tnum text-[12.5px] font-semibold text-slate-900">{t.reference}</span>
                          {t.mirror_of && (
                            <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                              mirror
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                          <span className="capitalize font-medium text-slate-600">{t.method}</span>
                          {t.mfs_type && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              {mfsTypeLabel(t.mfs_type)}
                            </span>
                          )}
                          {t.mfs_number && (
                            <span className="font-mono text-[10.5px] text-slate-500">
                              {t.mfs_number}
                            </span>
                          )}
                        </div>
                        {(t.trx_id || t.from_number) && (
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            {t.trx_id && (
                              <button
                                type="button"
                                onClick={() => void copyTrxId(t.id, t.trx_id!)}
                                title="Copy TrxID"
                                className="inline-flex items-center gap-1 rounded bg-brand-50/70 px-1.5 py-0.5 text-[10.5px] ring-1 ring-inset ring-brand-600/15 transition-colors hover:bg-brand-100/80 active:scale-[0.98]"
                              >
                                <span className="font-medium text-brand-700">TrxID</span>
                                <span className="font-mono font-semibold text-slate-900">{t.trx_id}</span>
                                {copiedTrxId === t.id ? (
                                  <Icon.Check width={11} height={11} className="text-emerald-600" />
                                ) : (
                                  <Icon.Copy width={11} height={11} className="text-brand-600/70" />
                                )}
                              </button>
                            )}
                            {t.from_number && (
                              <div className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] ring-1 ring-inset ring-slate-200">
                                <span className="font-medium text-slate-600">From</span>
                                <span className="font-mono font-semibold text-slate-900">{t.from_number}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      {!isAgent && (
                        <td className="px-2.5 py-2.5 align-top">
                          <div className="flex items-center gap-2">
                            <Avatar name={t.user_name} size="sm" color={s.avatar} />
                            <div className="min-w-0 max-w-[140px]">
                              <p className="truncate text-[13px] font-medium text-slate-900">{t.user_name}</p>
                              <p className="truncate text-[11px] text-slate-500">
                                {s.label}
                                {t.counterparty_name ? ` · ${t.counterparty_name}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                      )}
                      <td className="px-2.5 py-2.5 align-top">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-slate-800">
                            <span className={cn("h-1.5 w-1.5 rounded-full", t.type === "credit" ? "bg-emerald-500" : "bg-amber-500")} />
                            {t.note?.startsWith("Settlement")
                              ? t.kind === "deposit"
                                ? "Settlement Deposit"
                                : "Settlement Withdraw"
                              : KIND_LABEL[t.kind] ?? t.kind}
                          </span>
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[9.5px] font-semibold uppercase",
                              t.type === "credit" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                            )}
                          >
                            {t.type}
                          </span>
                        </div>
                        {(() => {
                          const cleanNote = (t.note ?? "")
                            .replace(/^Settlement (?:Deposit|Withdraw)\s*(?:—\s*)?/i, "")
                            .trim();
                          return cleanNote ? (
                            <p className="mt-0.5 max-w-[155px] truncate text-[11px] text-slate-400" title={cleanNote}>
                              {cleanNote}
                            </p>
                          ) : null;
                        })()}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-right align-top">
                        <span className={cn("tnum text-[13px] font-semibold", t.type === "credit" ? "text-emerald-700" : "text-amber-700")}>
                          {t.type === "credit" ? "+" : "−"}<Money amount={t.amount} />
                        </span>
                        {t.net_amount !== undefined && t.net_amount !== t.amount && (
                          <p className="tnum mt-0.5 text-[10.5px] text-slate-400">
                            Net <Money amount={t.net_amount} />
                          </p>
                        )}
                        {(() => {
                          const charge = t.charge_amount ?? 0;
                          const comm = t.commission_amount ?? 0;
                          const profit = t.admin_profit ?? 0;
                          if (charge === 0 && comm === 0 && profit === 0) return null;
                          return (
                            <div className="mt-0.5 flex flex-wrap justify-end gap-1.5 text-[10.5px]">
                              {charge > 0 && (
                                <span className="tnum text-amber-700">
                                  Chg <Money amount={charge} />
                                </span>
                              )}
                              {comm > 0 && (
                                <span className="tnum text-sky-700">
                                  Comm <Money amount={comm} />
                                </span>
                              )}
                              {profit !== 0 && (
                                <span className={cn("tnum font-semibold", profit > 0 ? "text-emerald-700" : "text-rose-600")}>
                                  Pft {profit > 0 ? "+" : "−"}<Money amount={Math.abs(profit)} />
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-right align-top">
                        {isAgent && t.user_id !== user?.id ? (
                          <span className="text-[12px] text-slate-400">—</span>
                        ) : (
                          <>
                            <span className={cn("tnum text-[13px] font-semibold", t.balance_after < 0 ? "text-rose-600" : "text-slate-900")}>
                              <Money amount={t.balance_after} />
                            </span>
                            <p className="tnum mt-0.5 text-[10.5px] text-slate-400">
                              from <Money amount={t.balance_before ?? 0} />
                            </p>
                          </>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 align-top">
                        <p className="text-[12px] font-medium text-slate-700">{formatDate(t.created_at)}</p>
                        <p className="text-[10.5px] text-slate-400">
                          {formatTime(t.created_at)} · {timeAgo(t.created_at)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 align-top">
                        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset", st.cls)}>
                          <span className={cn("h-1.5 w-1.5 rounded-full", st.dot)} />
                          {st.label}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2.5 pr-4 text-right align-top">
                        {(() => {
                          const items: MenuItem[] = [
                            {
                              label: "View details",
                              icon: <Icon.Eye width={15} height={15} />,
                              onClick: () => setDetailsTarget(t),
                            },
                            ...(t.trx_id
                              ? [
                                  {
                                    label: "Copy TrxID",
                                    icon: <Icon.Copy width={15} height={15} />,
                                    onClick: () => void copyTrxId(t.id, t.trx_id!),
                                  },
                                ]
                              : []),
                          ];
                          if (t.status === "draft" && canManageDrafts) {
                            items.push(
                              {
                                label: canReview ? "Submit & complete" : "Submit for approval",
                                icon: <Icon.Check width={15} height={15} />,
                                onClick: () =>
                                  act(
                                    t,
                                    () => submitDraft(t.id).unwrap(),
                                    canReview ? "Completed" : "Submitted",
                                    canReview ? "success" : "info"
                                  ),
                                disabled: busyId === t.id,
                              },
                              {
                                label: "Edit draft",
                                icon: <Icon.Edit width={15} height={15} />,
                                onClick: () => {
                                  setEditDraftTarget(t);
                                  setDraftAmount(String(t.amount));
                                  setDraftMethod(t.method || "manual");
                                  setDraftMfsNumber(t.mfs_number || "");
                                  setDraftNote(t.note || "");
                                },
                                disabled: busyId === t.id,
                              },
                              {
                                label: "Delete draft",
                                icon: <Icon.X width={15} height={15} />,
                                tone: "danger",
                                onClick: () => setDeleteDraftTarget(t),
                                disabled: busyId === t.id,
                              }
                            );
                          }
                          const canReviewRow =
                            (canReview ||
                              (isAgent &&
                                t.counterparty_id === user?.id &&
                                (t.kind === "deposit" || t.kind === "withdrawal") &&
                                !t.mirror_of)) &&
                            (t.status === "pending" || t.status === "processing");
                          if (canReviewRow) {
                            items.push(
                              {
                                label: "Approve",
                                icon: <Icon.Check width={15} height={15} />,
                                onClick: () => {
                                  setApproveNote("");
                                  setApproveFromNumber(t.from_number ?? "");
                                  setApproveTrxId(t.trx_id ?? "");
                                  setApproveTarget(t);
                                },
                                disabled: busyId === t.id,
                              },
                              {
                                label: "Reject",
                                icon: <Icon.Alert width={15} height={15} />,
                                tone: "danger",
                                onClick: () => {
                                  setRejectReason("");
                                  setRejectTarget(t);
                                },
                                disabled: busyId === t.id,
                              }
                            );
                          }
                          if (
                            canReview &&
                            t.kind === "withdrawal" &&
                            (t.status === "processing" || t.status === "pending") &&
                            !t.trx_id &&
                            !t.note?.includes("TrxID:")
                          ) {
                            items.push({
                              label: "Retry Payout",
                              icon: <Icon.Plug width={15} height={15} />,
                              onClick: async () => {
                                setBusyId(t.id);
                                try {
                                  const res = await retryTxn(t.id).unwrap();
                                  dispatch(
                                    pushToast({
                                      tone: "info",
                                      title: "Payout retry started",
                                      body: res.message,
                                    })
                                  );
                                } catch (err: unknown) {
                                  const msg =
                                    (err as { data?: { error?: string } })?.data?.error ??
                                    "Retry failed.";
                                  dispatch(
                                    pushToast({
                                      tone: "danger",
                                      title: "Retry failed",
                                      body: msg,
                                    })
                                  );
                                } finally {
                                  setBusyId(null);
                                }
                              },
                              disabled: busyId === t.id,
                            });
                          }
                          if (
                            canReview &&
                            Boolean(t.trx_id) &&
                            (t.status === "processing" || t.status === "pending" || t.status === "failed")
                          ) {
                            items.push({
                              label: "Fetch / Verify TrxID",
                              icon: <Icon.Search width={15} height={15} />,
                              onClick: async () => {
                                setBusyId(t.id);
                                try {
                                  const res = await reverify(t.id).unwrap();
                                  dispatch(
                                    pushToast({
                                      tone: res.verified ? "success" : "info",
                                      title: res.verified ? "Payment verified" : "Still processing",
                                      body: res.message,
                                    })
                                  );
                                } catch (err: unknown) {
                                  const msg =
                                    (err as { data?: { error?: string } })?.data?.error ??
                                    "Re-verify failed.";
                                  dispatch(
                                    pushToast({ tone: "danger", title: "Re-verify failed", body: msg })
                                  );
                                } finally {
                                  setBusyId(null);
                                }
                              },
                              disabled: busyId === t.id,
                            });
                          }
                          if (canReview && trxEditEnabled) {
                            const isRejected = t.status === "failed";
                            const createdMs = Date.parse(String(t.created_at));
                            const isAgedProcessing =
                              t.status === "processing" &&
                              !Number.isNaN(createdMs) &&
                              Date.now() - createdMs >= trxEditDelayMinutes * 60_000;
                            if (isRejected || isAgedProcessing) {
                              items.push({
                                label: "Edit TrxID",
                                icon: <Icon.Search width={15} height={15} />,
                                onClick: () => {
                                  setEditTrxValue(t.trx_id || "");
                                  setEditTrxTarget(t);
                                },
                                disabled: busyId === t.id,
                              });
                            }
                          }
                          if (canReverse) {
                            items.push({
                              label: "Reverse",
                              icon: <Icon.ArrowDown width={15} height={15} />,
                              tone: "danger",
                              onClick: () => act(t, () => reverse({ id: t.id }).unwrap(), "Reversed", "warning"),
                              disabled: busyId === t.id,
                            });
                          }
                          if (items.length === 0) {
                            return <span className="text-[12px] text-slate-300">—</span>;
                          }
                          return <Menu items={items} label={`Actions for ${t.reference}`} />;
                        })()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}

        <Pagination {...pg} onChange={pg.setPage} unit="transactions" />
      </Card>

      {canCreate && <RequestDrawer open={requestOpen} onClose={() => setRequestOpen(false)} />}
      {canCreate && <AddMoneyDrawer open={addMoneyOpen} onClose={() => setAddMoneyOpen(false)} />}
      <TransactionDetailsDrawer txn={detailsTarget} onClose={() => setDetailsTarget(null)} />

      <Drawer
        open={approveTarget !== null}
        onClose={() => setApproveTarget(null)}
        title={`Approve · ${approveTarget?.reference ?? ""}`}
        subtitle={
          approveTarget
            ? `Review ${approveTarget.user_name}'s live balance and transaction details before approving.`
            : ""
        }
      >
        {approveTarget && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const target = approveTarget;
              const noteVal = approveNote.trim();
              const fromVal = approveFromNumber.trim();
              const trxVal = approveTrxId.trim();
              setApproveTarget(null);
              await act(
                target,
                () =>
                  approve(
                    noteVal || fromVal || trxVal
                      ? {
                          id: target.id,
                          note: noteVal || undefined,
                          from_number: fromVal || undefined,
                          trx_id: trxVal || undefined,
                        }
                      : target.id
                  ).unwrap(),
                "Approved",
                "success"
              );
            }}
            className="space-y-4"
          >
            {/* Account Live Balance Check */}
            {canReview && (
              <div className="rounded-xl border border-line bg-sunken/40 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
                    Account Balance Check
                  </p>
                  {reviewUser && (
                    <span className="text-[11.5px] font-medium text-slate-600">
                      {reviewUser.name} · <span className="capitalize">{reviewUser.role}</span>
                    </span>
                  )}
                </div>
                {loadingReviewUser && !reviewUser ? (
                  <p className="text-[12px] text-slate-400">Checking live balance…</p>
                ) : reviewUser ? (
                  <div className="grid grid-cols-3 gap-2 text-[12px]">
                    <div className="rounded-lg bg-white p-2.5 border border-line-soft">
                      <p className="text-[11px] text-slate-400">Current Balance</p>
                      <p className="tnum font-semibold text-slate-900">
                        <Money amount={reviewUser.balance} />
                      </p>
                    </div>
                    <div className="rounded-lg bg-white p-2.5 border border-line-soft">
                      <p className="text-[11px] text-slate-400">Credit Limit</p>
                      <p className="tnum font-semibold text-slate-700">
                        <Money amount={reviewUser.credit_limit} />
                      </p>
                    </div>
                    <div className="rounded-lg bg-white p-2.5 border border-line-soft">
                      <p className="text-[11px] text-slate-400">Available Balance</p>
                      <p className="tnum font-semibold text-emerald-700">
                        <Money amount={reviewUser.balance + reviewUser.credit_limit} />
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>
            )}

            {/* Transaction & Net Impact */}
            <div className="rounded-xl border border-line bg-white p-3.5 space-y-2 text-[12.5px]">
              <p className="text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
                Transaction Breakdown
              </p>
              <div className="flex justify-between">
                <span className="text-slate-500">Type</span>
                <span className="font-semibold text-slate-900">{KIND_LABEL[approveTarget.kind]}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Method / Channel</span>
                <span className="font-mono capitalize text-slate-800">
                  {approveTarget.mfs_provider || approveTarget.method || "manual"}
                  {approveTarget.mfs_type ? ` (${mfsTypeLabel(approveTarget.mfs_type)})` : ""}
                </span>
              </div>
              {approveTarget.mfs_number && (
                <div className="flex justify-between">
                  <span className="text-slate-500">MFS Number</span>
                  <span className="font-mono text-slate-800">{approveTarget.mfs_number}</span>
                </div>
              )}
              {approveTarget.note && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500 shrink-0">Merchant Note</span>
                  <span className="text-right text-slate-800">{approveTarget.note}</span>
                </div>
              )}
              <div className="border-t border-line-soft pt-2 flex justify-between">
                <span className="text-slate-500">Requested Amount</span>
                <span className="tnum font-semibold text-slate-900">
                  <Money amount={approveTarget.amount} />
                </span>
              </div>
              {(approveTarget.charge_amount ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Charge</span>
                  <span className="tnum text-rose-600">
                    −<Money amount={approveTarget.charge_amount ?? 0} />
                  </span>
                </div>
              )}
              {reviewUser && (
                <div className="border-t border-line-soft pt-2 flex justify-between font-semibold">
                  <span className="text-slate-700">Balance After Approval</span>
                  <span className="tnum text-emerald-700">
                    <Money
                      amount={
                        approveTarget.kind === "deposit"
                          ? reviewUser.balance + (approveTarget.amount - (approveTarget.charge_amount ?? 0))
                          : reviewUser.balance
                      }
                    />
                  </span>
                </div>
              )}
            </div>

            {approveTarget.kind === "withdrawal" && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="From Number" hint="sender SIM (optional)">
                  <Input
                    value={approveFromNumber}
                    onChange={(e) => setApproveFromNumber(e.target.value)}
                    placeholder="e.g. 01603847437"
                  />
                </Field>
                <Field label="TrxID" hint="optional">
                  <Input
                    value={approveTrxId}
                    onChange={(e) => setApproveTrxId(e.target.value)}
                    placeholder="e.g. 76HTSV2J"
                  />
                </Field>
              </div>
            )}

            <Field label="Approval note" hint="optional">
              <Input
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
                placeholder="e.g. Verified TrxID / settled"
              />
            </Field>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => setApproveTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                className="flex-1"
                loading={busyId === approveTarget.id}
              >
                Confirm approve
              </Button>
            </div>
          </form>
        )}
      </Drawer>

      <Drawer
        open={rejectTarget !== null}
        onClose={() => setRejectTarget(null)}
        title={`Reject · ${rejectTarget?.reference ?? ""}`}
        subtitle={
          rejectTarget
            ? rejectTarget.kind === "withdrawal"
              ? `Rejecting this withdrawal will release ৳${rejectTarget.amount.toLocaleString()} back to ${isAgent ? "the merchant" : rejectTarget.user_name}'s available balance.`
              : `Rejecting this deposit will mark it failed with no balance change.`
            : ""
        }
      >
        <form onSubmit={submitReject} className="space-y-4">
          {reviewUser && rejectTarget && (
            <div className="rounded-xl border border-line bg-sunken/40 p-3 text-[12px]">
              <p className="text-[11px] text-slate-400">Current Balance</p>
              <p className="tnum font-semibold text-slate-900">
                <Money amount={reviewUser.balance} />
              </p>
            </div>
          )}
          <Field label="Rejection reason" hint="optional">
            <Input
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Invalid TrxID or amount mismatch"
            />
          </Field>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" className="flex-1">
              Confirm reject
            </Button>
          </div>
        </form>
      </Drawer>

      <Drawer
        open={bulkRejectOpen}
        onClose={() => setBulkRejectOpen(false)}
        title={`Bulk reject · ${selectedIds.length} transaction${selectedIds.length === 1 ? "" : "s"}`}
        subtitle="Only pending and processing transactions will be rejected. Approved (completed) transactions are never affected."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (selectedIds.length === 0) return;
            try {
              const res = await bulkReject({
                ids: selectedIds,
                reason: bulkRejectReason.trim() || undefined,
              }).unwrap();
              dispatch(
                pushToast({
                  tone: res.rejected > 0 ? "warning" : "info",
                  title: `Rejected ${res.rejected} transaction${res.rejected === 1 ? "" : "s"}`,
                  body:
                    res.skipped > 0
                      ? `${res.skipped} skipped (already completed or finalized).`
                      : undefined,
                })
              );
              setSelectedIds([]);
              setBulkRejectOpen(false);
            } catch (err: unknown) {
              const ex = err as { data?: { error?: string } };
              dispatch(
                pushToast({
                  tone: "danger",
                  title: "Bulk reject failed",
                  body: ex?.data?.error ?? "Rejected.",
                })
              );
            }
          }}
          className="space-y-4"
        >
          <Field label="Rejection reason" hint="optional — applies to all selected">
            <Input
              value={bulkRejectReason}
              onChange={(e) => setBulkRejectReason(e.target.value)}
              placeholder="e.g. Abandoned checkout / invalid TrxID"
            />
          </Field>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setBulkRejectOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              className="flex-1"
              loading={bulkRejecting}
            >
              Confirm reject ({selectedIds.length})
            </Button>
          </div>
        </form>
      </Drawer>

      <Drawer
        open={editTrxTarget !== null}
        onClose={() => setEditTrxTarget(null)}
        title={`Edit TrxID · ${editTrxTarget?.reference ?? ""}`}
        subtitle={
          editTrxTarget
            ? `Update TrxID for this ${editTrxTarget.status === "failed" ? "rejected" : "processing"} transaction and re-queue for upstream verification.`
            : ""
        }
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!editTrxTarget || !editTrxValue.trim()) return;
            try {
              await updateTrxId({
                id: editTrxTarget.id,
                trx_id: editTrxValue.trim(),
              }).unwrap();
              dispatch(
                pushToast({
                  tone: "success",
                  title: "TrxID updated",
                  body: `${editTrxTarget.reference} · ${editTrxValue.trim()}`,
                })
              );
              setEditTrxTarget(null);
            } catch (err: unknown) {
              const msg =
                (err as { data?: { error?: string } })?.data?.error ??
                "Failed to update TrxID.";
              dispatch(pushToast({ tone: "danger", title: "Update failed", body: msg }));
            }
          }}
          className="space-y-4"
        >
          <Field label="Transaction ID (TrxID)" required>
            <Input
              value={editTrxValue}
              onChange={(e) => setEditTrxValue(e.target.value)}
              placeholder="e.g. DLF4UREF6C"
              className="font-mono uppercase"
              required
            />
          </Field>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setEditTrxTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" className="flex-1" loading={updatingTrxId}>
              Save
            </Button>
          </div>
        </form>
      </Drawer>

      <Drawer
        open={editDraftTarget !== null}
        onClose={() => setEditDraftTarget(null)}
        title={`Edit draft · ${editDraftTarget?.reference ?? ""}`}
        subtitle={editDraftTarget ? `${editDraftTarget.user_name} · ${KIND_LABEL[editDraftTarget.kind]}` : ""}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!editDraftTarget) return;
            try {
              await updateDraft({
                id: editDraftTarget.id,
                amount: Number(draftAmount),
                method: draftMethod.trim() || undefined,
                mfs_number: draftMfsNumber.trim() || undefined,
                note: draftNote.trim(),
              }).unwrap();
              dispatch(
                pushToast({
                  tone: "success",
                  title: "Draft updated",
                  body: editDraftTarget.reference,
                })
              );
              setEditDraftTarget(null);
            } catch (err: unknown) {
              const ex = err as { data?: { error?: string } };
              dispatch(pushToast({ tone: "danger", title: "Update failed", body: ex?.data?.error ?? "Rejected." }));
            }
          }}
          className="space-y-4"
        >
          <Field label="Amount (BDT)" required>
            <Input
              type="number"
              min="1"
              step="0.01"
              value={draftAmount}
              onChange={(e) => setDraftAmount(e.target.value)}
              className="font-mono"
            />
          </Field>
          <Field label="Method">
            <Input value={draftMethod} onChange={(e) => setDraftMethod(e.target.value)} placeholder="manual / bkash / nagad" />
          </Field>
          <Field label="MFS Number" hint="optional">
            <Input value={draftMfsNumber} onChange={(e) => setDraftMfsNumber(e.target.value)} placeholder="017XXXXXXXX" />
          </Field>
          <Field label="Note" hint="optional">
            <Input value={draftNote} onChange={(e) => setDraftNote(e.target.value)} placeholder="Internal note" />
          </Field>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setEditDraftTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingDraft} className="flex-1">
              Save draft
            </Button>
          </div>
        </form>
      </Drawer>

      <ConfirmModal
        open={deleteDraftTarget !== null}
        onClose={() => setDeleteDraftTarget(null)}
        title={`Delete draft · ${deleteDraftTarget?.reference ?? ""}`}
        description={
          deleteDraftTarget
            ? `Permanently delete this draft (${KIND_LABEL[deleteDraftTarget.kind]} of ৳${deleteDraftTarget.amount.toLocaleString()})?`
            : ""
        }
        confirmLabel="Delete draft"
        tone="danger"
        loading={deleteDraftTarget !== null && busyId === deleteDraftTarget.id}
        onConfirm={async () => {
          if (!deleteDraftTarget) return;
          const target = deleteDraftTarget;
          setDeleteDraftTarget(null);
          setBusyId(target.id);
          try {
            await deleteDraft(target.id).unwrap();
            dispatch(pushToast({ tone: "info", title: `Deleted · ${target.reference}` }));
          } catch (err: unknown) {
            const ex = err as { data?: { error?: string } };
            dispatch(pushToast({ tone: "danger", title: "Delete failed", body: ex?.data?.error ?? "Rejected." }));
          } finally {
            setBusyId(null);
          }
        }}
      />
    </>
  );
}
