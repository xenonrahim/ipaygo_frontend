"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import { startImpersonation } from "@/store/authSlice";
import {
  useGetTransactionsQuery,
  useGetUsersQuery,
  useImpersonateMutation,
} from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
  StatCard,
} from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { cn, formatDate, roleStyle } from "@/lib/cn";
import { Pagination, usePagination } from "@/components/ui/Pagination";

export default function MerchantsPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, has } = usePermissions();
  const canReadTxns = has("transactions:read");
  const isAdmin = user?.role === "admin";

  const [query, setQuery] = useState("");
  const [impId, setImpId] = useState<number | null>(null);

  const { data, isLoading } = useGetUsersQuery({ role: "merchant" });
  const { data: txnData } = useGetTransactionsQuery({ limit: 500 }, { skip: !canReadTxns });
  const [impersonate, { isLoading: imping }] = useImpersonateMutation();

  const all = useMemo(() => data?.users ?? [], [data]);
  const txns = useMemo(() => txnData?.transactions ?? [], [txnData]);

  // Per-merchant aggregates from the ledger.
  const stats = useMemo(() => {
    const pending: Record<number, number> = {};
    const volume: Record<number, number> = {};
    for (const t of txns) {
      if (t.status === "pending") pending[t.user_id] = (pending[t.user_id] ?? 0) + 1;
      if (t.status === "completed") volume[t.user_id] = (volume[t.user_id] ?? 0) + t.amount;
    }
    return { pending, volume };
  }, [txns]);

  const merchants = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)
    );
  }, [all, query]);

  const pg = usePagination(merchants, 8);

  const ms = roleStyle("merchant");
  const active = all.filter((m) => m.is_active).length;
  const totalBalance = all.reduce((s, m) => s + m.balance, 0);
  const totalHeld = all.reduce((s, m) => s + m.held, 0);
  const totalCredit = all.reduce((s, m) => s + m.credit_limit, 0);
  const pendingTotal = Object.values(stats.pending).reduce((s, n) => s + n, 0);

  const loginAs = async (id: number, name: string) => {
    setImpId(id);
    try {
      const session = await impersonate(id).unwrap();
      dispatch(startImpersonation(session));
      dispatch(pushToast({ tone: "info", title: `Signed in as ${name}`, body: "Viewing the console as this merchant." }));
      router.push("/overview");
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Could not sign in", body: e?.data?.error ?? "The gateway rejected this." }));
    } finally {
      setImpId(null);
    }
  };

  if (!user) return null;

  return (
    <>
      <PageHeader
        title="Merchants"
        description="Merchant accounts on the gateway — balances they hold, funds reserved and pending activity."
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="p-5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="mt-3 h-7 w-16" />
            </Card>
          ))
        ) : (
          <>
            <StatCard
              label="Total merchants"
              value={all.length}
              icon={<Icon.Store width={18} height={18} />}
              tone="amber"
              footnote={`${active} active · ${all.length - active} disabled`}
            />
            <StatCard
              label="Combined balance"
              value={<Money amount={totalBalance} />}
              icon={<Icon.Card width={18} height={18} />}
              tone="emerald"
              footnote={totalCredit > 0 ? <>credit line <Money amount={totalCredit} /></> : "across all merchants"}
            />
            <StatCard
              label="Reserved (held)"
              value={<Money amount={totalHeld} />}
              icon={<Icon.Receipt width={18} height={18} />}
              tone="brand"
              footnote="in pending withdrawals"
            />
            <StatCard
              label="Pending requests"
              value={pendingTotal}
              icon={<Icon.Trend width={18} height={18} />}
              tone="violet"
              footnote="awaiting review"
            />
          </>
        )}
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-line-soft p-4 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-[14px] font-semibold text-slate-900">Merchant list</h3>
          <div className="relative sm:w-[260px]">
            <Icon.Search
              width={16}
              height={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search merchants…"
              aria-label="Search merchants"
              className="h-9.5 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all duration-150 hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : merchants.length === 0 ? (
          <EmptyState
            icon={<Icon.Store width={20} height={20} />}
            title={query ? "No matching merchants" : "No merchants yet"}
            body={
              query
                ? "Try a different search term."
                : "Create a merchant account from the Directory to see it here."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-5 py-2.5">Merchant</th>
                  <th className="px-5 py-2.5 text-right">Balance</th>
                  <th className="px-5 py-2.5 text-right">Held</th>
                  <th className="px-5 py-2.5 text-right">Volume</th>
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5">Joined</th>
                  {isAdmin && <th className="px-5 py-2.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {pg.slice.map((m) => {
                  const pendingCount = stats.pending[m.id] ?? 0;
                  return (
                    <tr key={m.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={m.name} size="sm" color={ms.avatar} />
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 truncate text-[13.5px] font-medium text-slate-900">
                              {m.name}
                              {pendingCount > 0 && (
                                <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-700">
                                  {pendingCount} pending
                                </span>
                              )}
                            </p>
                            <p className="truncate text-[12px] text-slate-500">{m.email} · #{m.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span className={cn("tnum text-[13px] font-semibold", m.balance < 0 ? "text-rose-600" : m.balance > 0 ? "text-slate-900" : "text-slate-400")}>
                          <Money amount={m.balance} />
                        </span>
                        {m.credit_limit > 0 && (
                          <p className="text-[11px] text-slate-400">limit <Money amount={m.credit_limit} /></p>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span className={cn("tnum text-[12.5px]", m.held > 0 ? "text-amber-700" : "text-slate-300")}>
                          {m.held > 0 ? <Money amount={m.held} /> : "—"}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span className="tnum text-[12.5px] text-slate-600">
                          {stats.volume[m.id] ? <Money amount={stats.volume[m.id]} /> : "—"}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className={cn("inline-flex items-center gap-1.5 text-[12.5px] font-medium", m.is_active ? "text-emerald-700" : "text-rose-600")}>
                          <span className={cn("h-1.5 w-1.5 rounded-full", m.is_active ? "bg-emerald-500" : "bg-rose-500")} />
                          {m.is_active ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-[12.5px] text-slate-500">{formatDate(m.created_at)}</td>
                      {isAdmin && (
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {m.is_active && (
                              <Button
                                size="sm"
                                variant="ghost"
                                loading={impId === m.id}
                                disabled={imping}
                                onClick={() => loginAs(m.id, m.name)}
                                icon={<Icon.Logout width={13} height={13} />}
                              >
                                Login as
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination {...pg} onChange={pg.setPage} unit="merchants" />
      </Card>
    </>
  );
}
