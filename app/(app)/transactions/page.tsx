"use client";

import { useMemo, useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import {
  useApproveTransactionMutation,
  useGetTransactionsQuery,
  useRejectTransactionMutation,
  useReverseTransactionMutation,
  type BalanceTransaction,
  type TxnKind,
  type TxnStatus,
} from "@/store/apiSlice";
import { RequestDrawer } from "./RequestDrawer";
import { Drawer } from "@/components/ui/Drawer";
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
import { cn, roleStyle, timeAgo } from "@/lib/cn";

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

const STATUS_TABS: { value: TxnStatus | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "draft", label: "Drafts" },
  { value: "pending", label: "Pending" },
  { value: "completed", label: "Completed" },
  { value: "failed", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
  { value: "reversed", label: "Reversed" },
];

export default function TransactionsPage() {
  const dispatch = useAppDispatch();
  const { has } = usePermissions();
  const canRead = has("transactions:read");
  const canReview = has("transactions:approve");
  const canCreate = has("transactions:create");

  const { data, isLoading } = useGetTransactionsQuery({ limit: 500 }, { skip: !canRead });

  // Filters
  const [statusF, setStatusF] = useState<TxnStatus | "">("");
  const [kind, setKind] = useState<TxnKind | "">("");
  const [txnType, setTxnType] = useState<"credit" | "debit" | "">("");
  const [roleF, setRoleF] = useState("");
  const [methodF, setMethodF] = useState("");
  const [accountF, setAccountF] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [query, setQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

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
  const [rejectTarget, setRejectTarget] = useState<BalanceTransaction | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const [approve] = useApproveTransactionMutation();
  const [reject] = useRejectTransactionMutation();
  const [reverse] = useReverseTransactionMutation();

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
      if (statusF && t.status !== statusF) return false;
      if (kind && t.kind !== kind) return false;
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
        !(t.mfs_number && t.mfs_number.toLowerCase().includes(q)) &&
        !(t.counterparty_name && t.counterparty_name.toLowerCase().includes(q))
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
      dispatch(
        pushToast({
          tone,
          title: `${verb} · ${t.reference}`,
          body: `${t.user_name} · balance now ৳${res.user.balance.toLocaleString()}`,
        })
      );
      dispatch(
        notify({
          tone,
          title: `${verb} ${t.reference}`,
          body: `${t.user_name} · ৳${t.amount.toLocaleString()}`,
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
        description="Filter by status, debit/credit, role, MFS provider, account or date. Admins approve or reject pending requests."
        icon={<Icon.Receipt width={20} height={20} />}
        action={
          canCreate ? (
            <Button variant="primary" icon={<Icon.Plus width={16} height={16} />} onClick={() => setRequestOpen(true)}>
              New request
            </Button>
          ) : undefined
        }
      />

      <Card>
        {/* Compact Single-Row Filter Bar */}
        <div className="border-b border-line-soft px-4 py-3">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-sunken p-1">
              {STATUS_TABS.map((tab) => {
                const active = statusF === tab.value;
                return (
                  <button
                    key={tab.label}
                    onClick={() => setStatusF(tab.value)}
                    className={cn(
                      "flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-all duration-150",
                      active ? "bg-white text-slate-900 shadow-card" : "text-slate-500 hover:text-slate-800"
                    )}
                  >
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

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-[240px]">
                <Icon.Search width={15} height={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search ref, account, MFS…"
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

              {filtersActive && (
                <Button size="sm" variant="ghost" onClick={clearFilters} className="text-slate-500 hover:text-rose-600">
                  Reset
                </Button>
              )}

              <span className="ml-0.5 whitespace-nowrap rounded-md bg-slate-100 px-2 py-1 text-[11.5px] text-slate-500">
                <span className="tnum font-semibold text-slate-800">{rows.length}</span> / {all.length}
              </span>
            </div>
          </div>

          {filtersOpen && (
            <div className="mt-3 grid grid-cols-1 gap-2 border-t border-line-soft pt-3 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
              <Select value={kind} onChange={(e) => setKind(e.target.value as TxnKind | "")} aria-label="Kind">
                <option value="">All kinds</option>
                <option value="deposit">Deposit</option>
                <option value="withdrawal">Withdrawal</option>
                <option value="adjustment">Adjustment</option>
                <option value="reversal">Reversal</option>
              </Select>

              <Select value={txnType} onChange={(e) => setTxnType(e.target.value as "credit" | "debit" | "")} aria-label="Debit or Credit">
                <option value="">Credit &amp; Debit</option>
                <option value="credit">Credit (+)</option>
                <option value="debit">Debit (−)</option>
              </Select>

              <Select value={roleF} onChange={(e) => setRoleF(e.target.value)} aria-label="Role">
                <option value="">All roles</option>
                <option value="merchant">Merchant</option>
                <option value="partner">Partner</option>
                <option value="agent">Agent</option>
                <option value="admin">Admin</option>
              </Select>

              <Select value={methodF} onChange={(e) => setMethodF(e.target.value)} aria-label="Method">
                <option value="">All methods</option>
                {methodOptions.map((m) => (
                  <option key={m} value={m}>
                    {m[0].toUpperCase() + m.slice(1)}
                  </option>
                ))}
              </Select>

              <Select value={accountF} onChange={(e) => setAccountF(e.target.value)} aria-label="Account">
                <option value="">All accounts</option>
                {accountOptions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({roleStyle(a.role).label})
                  </option>
                ))}
              </Select>

              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="From date"
                title="From date"
                className="h-9.5 w-full rounded-lg border border-line bg-white px-2.5 text-[12.5px] text-slate-700 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
              />

              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="To date"
                title="To date"
                className="h-9.5 w-full rounded-lg border border-line bg-white px-2.5 text-[12.5px] text-slate-700 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
              />
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : pg.total === 0 ? (
          <EmptyState
            icon={<Icon.Receipt width={20} height={20} />}
            title={all.length === 0 ? "No transactions yet" : "No matching transactions"}
            body={
              all.length === 0
                ? "Submit a deposit or withdrawal request to get started."
                : "Adjust or clear the filters to see more entries."
            }
            action={
              filtersActive ? (
                <Button onClick={clearFilters}>Clear filters</Button>
              ) : canCreate ? (
                <Button variant="primary" onClick={() => setRequestOpen(true)}>New request</Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto lg:overflow-visible">
            <table className="w-full min-w-[680px] border-collapse text-left lg:min-w-0">
              <thead className="bg-slate-50/95 backdrop-blur lg:sticky lg:top-16 lg:z-20">
                <tr className="border-b border-line-soft text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-3 py-3">Account</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="px-3 py-3 text-right">Balance</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {pg.slice.map((t) => {
                  const s = roleStyle(t.user_role);
                  const st = STATUS_STYLE[t.status] ?? { ...UNKNOWN_STATUS, label: t.status };
                  const dimmed = t.status === "failed" || t.status === "reversed" || t.status === "cancelled";
                  const canReverse = canReview && t.status === "completed" && t.kind !== "reversal" && !t.mirror_of;
                  return (
                    <tr key={t.id} className={cn("group transition-colors hover:bg-slate-50/80", dimmed && "opacity-70")}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <span className="tnum text-[13px] font-semibold text-slate-900">{t.reference}</span>
                          {t.mirror_of && (
                            <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                              mirror
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-500">
                          <span className="capitalize font-medium text-slate-600">{t.method}</span>
                          {t.mfs_type && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                              {t.mfs_type}
                            </span>
                          )}
                          {t.mfs_number && (
                            <span className="font-mono text-[11px] text-slate-500">
                              {t.mfs_number}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={t.user_name} size="sm" color={s.avatar} />
                          <div className="min-w-0">
                            <p className="truncate text-[13.5px] font-medium text-slate-900">{t.user_name}</p>
                            <p className="truncate text-[11.5px] text-slate-500">
                              {s.label}
                              {t.counterparty_name ? ` · vs ${t.counterparty_name}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-800">
                            <span className={cn("h-1.5 w-1.5 rounded-full", t.type === "credit" ? "bg-emerald-500" : "bg-amber-500")} />
                            {KIND_LABEL[t.kind] ?? t.kind}
                          </span>
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase",
                              t.type === "credit" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                            )}
                          >
                            {t.type}
                          </span>
                        </div>
                        {t.note && (
                          <p className="mt-0.5 max-w-[170px] truncate text-[11.5px] text-slate-400" title={t.note}>
                            {t.note}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right">
                        <span className={cn("tnum text-[13.5px] font-semibold", t.type === "credit" ? "text-emerald-700" : "text-amber-700")}>
                          {t.type === "credit" ? "+" : "−"}<Money amount={t.amount} />
                        </span>
                        {((t.charge_amount ?? 0) > 0 || (t.commission_amount ?? 0) > 0) && (
                          <p className="tnum mt-0.5 text-[11px] text-slate-400">
                            {(t.charge_amount ?? 0) > 0 ? `fee ৳${t.charge_amount}` : ""}
                            {(t.charge_amount ?? 0) > 0 && (t.commission_amount ?? 0) > 0 ? " · " : ""}
                            {(t.commission_amount ?? 0) > 0 ? `comm ৳${t.commission_amount}` : ""}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right">
                        <span className={cn("tnum text-[13.5px] font-semibold", t.balance_after < 0 ? "text-rose-600" : "text-slate-900")}>
                          <Money amount={t.balance_after} />
                        </span>
                        <p className="tnum mt-0.5 text-[11px] text-slate-400">
                          from <Money amount={t.balance_before ?? 0} />
                          {t.held_after > 0 && (
                            <> · held <Money amount={t.held_after} /></>
                          )}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ring-1 ring-inset", st.cls)}>
                          <span className={cn("h-1.5 w-1.5 rounded-full", st.dot)} />
                          {st.label}
                        </span>
                        <p className="mt-0.5 text-[11px] text-slate-400">{timeAgo(t.created_at)}</p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {(() => {
                          const items: MenuItem[] = [];
                          if (canReview && t.status === "pending") {
                            items.push(
                              {
                                label: "Approve",
                                icon: <Icon.Check width={15} height={15} />,
                                onClick: () => act(t, () => approve(t.id).unwrap(), "Approved", "success"),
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
        )}

        <Pagination {...pg} onChange={pg.setPage} unit="transactions" />
      </Card>

      {canCreate && <RequestDrawer open={requestOpen} onClose={() => setRequestOpen(false)} />}

      <Drawer
        open={rejectTarget !== null}
        onClose={() => setRejectTarget(null)}
        title={`Reject · ${rejectTarget?.reference ?? ""}`}
        subtitle={
          rejectTarget
            ? rejectTarget.kind === "withdrawal"
              ? `Rejecting this withdrawal will release ৳${rejectTarget.amount.toLocaleString()} back to ${rejectTarget.user_name}'s available balance.`
              : `Rejecting this deposit will mark it failed with no balance change.`
            : ""
        }
      >
        <form onSubmit={submitReject} className="space-y-4">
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
    </>
  );
}
