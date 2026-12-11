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
import { Icon } from "@/components/ui/Icons";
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
import { Money, Toolbar } from "@/components/ui/preview";
import { Pagination, usePagination } from "@/components/ui/Pagination";
import { cn, roleStyle, timeAgo } from "@/lib/cn";

const KIND_LABEL: Record<TxnKind, string> = {
  deposit: "Deposit",
  withdrawal: "Withdrawal",
  adjustment: "Adjustment",
  reversal: "Reversal",
};

const STATUS_STYLE: Record<TxnStatus, { cls: string; dot: string; label: string }> = {
  pending: { cls: "bg-amber-50 text-amber-700 ring-amber-600/15", dot: "bg-amber-500", label: "Pending" },
  completed: { cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/15", dot: "bg-emerald-500", label: "Completed" },
  failed: { cls: "bg-rose-50 text-rose-700 ring-rose-600/15", dot: "bg-rose-500", label: "Rejected" },
  reversed: { cls: "bg-slate-100 text-slate-600 ring-slate-500/15", dot: "bg-slate-400", label: "Reversed" },
};

export default function TransactionsPage() {
  const dispatch = useAppDispatch();
  const { has } = usePermissions();
  const canRead = has("transactions:read");
  const canReview = has("transactions:approve");
  const canCreate = has("transactions:create");

  const { data, isLoading } = useGetTransactionsQuery({ limit: 400 }, { skip: !canRead });

  const [kind, setKind] = useState<TxnKind | "">("");
  const [statusF, setStatusF] = useState<TxnStatus | "">("");
  const [query, setQuery] = useState("");
  const [requestOpen, setRequestOpen] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [approve] = useApproveTransactionMutation();
  const [reject] = useRejectTransactionMutation();
  const [reverse] = useReverseTransactionMutation();

  const all = useMemo(() => data?.transactions ?? [], [data]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter(
      (t) =>
        (!kind || t.kind === kind) &&
        (!statusF || t.status === statusF) &&
        (!q ||
          t.user_name.toLowerCase().includes(q) ||
          t.reference.toLowerCase().includes(q) ||
          t.note.toLowerCase().includes(q))
    );
  }, [all, kind, statusF, query]);

  const pg = usePagination(rows, 12);

  const pending = all.filter((t) => t.status === "pending");
  const pendingAmt = pending.reduce((s, t) => s + t.amount, 0);
  const completed = all.filter((t) => t.status === "completed");
  const credited = completed.filter((t) => t.type === "credit").reduce((s, t) => s + t.amount, 0);
  const debited = completed.filter((t) => t.type === "debit").reduce((s, t) => s + t.amount, 0);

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
      dispatch(notify({ tone, title: `${verb} ${t.reference}`, body: `${t.user_name} · ৳${t.amount.toLocaleString()}` }));
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: `Could not ${verb.toLowerCase()}`, body: e?.data?.error ?? "The gateway rejected this." }));
    } finally {
      setBusyId(null);
    }
  };

  if (!canRead) {
    return (
      <>
        <PageHeader title="Transactions" />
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
        description="Deposits and withdrawals move through pending → completed. Admins approve, reject or reverse."
        action={
          canCreate ? (
            <Button variant="primary" icon={<Icon.Plus width={16} height={16} />} onClick={() => setRequestOpen(true)}>
              New request
            </Button>
          ) : undefined
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => setStatusF(statusF === "pending" ? "" : "pending")}
          className="text-left"
        >
          <StatCard
            label="Pending review"
            value={pending.length}
            icon={<Icon.Receipt width={18} height={18} />}
            tone="amber"
            footnote={<><Money amount={pendingAmt} /> awaiting</>}
          />
        </button>
        <StatCard label="Credited" value={<Money amount={credited} />} icon={<Icon.Plus width={18} height={18} />} tone="emerald" footnote="Completed" />
        <StatCard label="Debited" value={<Money amount={debited} />} icon={<Icon.Trend width={18} height={18} />} tone="brand" footnote="Completed" />
        <StatCard label="Net settled" value={<Money amount={credited - debited} />} icon={<Icon.Chart width={18} height={18} />} tone="violet" footnote={`${all.length} entries`} />
      </div>

      <Card>
        <Toolbar>
          <div className="relative flex-1 lg:max-w-[260px]">
            <Icon.Search width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Reference, account or note…"
              className="h-9.5 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
            />
          </div>
          <Select value={kind} onChange={(e) => setKind(e.target.value as TxnKind | "")} className="w-[150px]">
            <option value="">All kinds</option>
            <option value="deposit">Deposit</option>
            <option value="withdrawal">Withdrawal</option>
            <option value="adjustment">Adjustment</option>
            <option value="reversal">Reversal</option>
          </Select>
          <Select value={statusF} onChange={(e) => setStatusF(e.target.value as TxnStatus | "")} className="w-[150px]">
            <option value="">All status</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="failed">Rejected</option>
            <option value="reversed">Reversed</option>
          </Select>
        </Toolbar>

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
                : "Adjust the search or filters."
            }
            action={
              canCreate && all.length === 0 ? (
                <Button variant="primary" onClick={() => setRequestOpen(true)}>New request</Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-5 py-2.5">Reference</th>
                  <th className="px-5 py-2.5">Account</th>
                  <th className="px-5 py-2.5">Kind</th>
                  <th className="px-5 py-2.5 text-right">Amount</th>
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5 text-right">When</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {pg.slice.map((t) => {
                  const s = roleStyle(t.user_role);
                  const st = STATUS_STYLE[t.status];
                  const dimmed = t.status === "failed" || t.status === "reversed";
                  const canReverse = canReview && t.status === "completed" && t.kind !== "reversal";
                  return (
                    <tr key={t.id} className={cn("transition-colors hover:bg-slate-50/70", dimmed && "opacity-70")}>
                      <td className="px-5 py-3">
                        <span className="tnum text-[12px] font-medium text-slate-500">{t.reference}</span>
                        <p className="text-[11px] capitalize text-slate-400">{t.method}</p>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={t.user_name} size="xs" color={s.avatar} />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-slate-900">{t.user_name}</p>
                            <p className="text-[11px] text-slate-400">{s.label}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-slate-700">
                          <span className={cn("h-1.5 w-1.5 rounded-full", t.type === "credit" ? "bg-emerald-500" : "bg-amber-500")} />
                          {KIND_LABEL[t.kind]}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span className={cn("tnum font-semibold", t.type === "credit" ? "text-emerald-700" : "text-amber-700")}>
                          {t.type === "credit" ? "+" : "−"}<Money amount={t.amount} />
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset", st.cls)}>
                          <span className={cn("h-1.5 w-1.5 rounded-full", st.dot)} />
                          {st.label}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right text-[12px] text-slate-500">{timeAgo(t.created_at)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {canReview && t.status === "pending" && (
                            <>
                              <Button size="sm" variant="primary" loading={busyId === t.id}
                                className="bg-emerald-600 hover:bg-emerald-700"
                                icon={<Icon.Check width={13} height={13} />}
                                onClick={() => act(t, () => approve(t.id).unwrap(), "Approved", "success")}>
                                Approve
                              </Button>
                              <Button size="sm" variant="danger" loading={busyId === t.id}
                                onClick={() => act(t, () => reject({ id: t.id }).unwrap(), "Rejected", "warning")}>
                                Reject
                              </Button>
                            </>
                          )}
                          {canReverse && (
                            <Button size="sm" variant="subtle" loading={busyId === t.id}
                              onClick={() => act(t, () => reverse({ id: t.id }).unwrap(), "Reversed", "warning")}>
                              Reverse
                            </Button>
                          )}
                          {!canReview || (t.status !== "pending" && !canReverse) ? (
                            <span className="text-[12px] text-slate-300">—</span>
                          ) : null}
                        </div>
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
    </>
  );
}
