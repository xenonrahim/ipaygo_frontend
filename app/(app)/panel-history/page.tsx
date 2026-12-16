"use client";

import { useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useGetAllMFSQuery,
  useGetUpstreamHistoryEntriesQuery,
  useSyncUpstreamHistoryEntriesMutation,
  type MFSAccount,
  type UpstreamHistoryEntry,
} from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  PageHeader,
  Select,
  StatCard,
} from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

const OUTGOING_DIRS = new Set(["out", "outgoing", "debit", "dr", "sent", "send"]);

function isOutgoing(dir: string) {
  return OUTGOING_DIRS.has(dir.trim().toLowerCase());
}

function formatBDT(amount: number) {
  return `৳${Number(amount || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatTime(unixTs: number, isoFallback: string) {
  const d = unixTs && unixTs > 0 ? new Date(unixTs * 1000) : new Date(isoFallback);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function PanelHistoryPage() {
  const dispatch = useAppDispatch();
  const { user } = usePermissions();
  const isAdmin = user?.role === "admin";

  const [search, setSearch] = useState("");
  const [operator, setOperator] = useState("");
  const [direction, setDirection] = useState("");
  const [mfsFilter, setMfsFilter] = useState<string>("");
  const [page, setPage] = useState(1);
  const limit = 50;

  const [syncProvider, setSyncProvider] = useState<string>("");
  const [syncSimId, setSyncSimId] = useState<string>("");
  const [syncTrxId, setSyncTrxId] = useState<string>("");

  const { data: mfsData } = useGetAllMFSQuery(undefined, { skip: !isAdmin });
  const mfsAccounts: MFSAccount[] = mfsData?.accounts ?? [];
  const syncProviders = Array.from(
    new Set(mfsAccounts.map((a) => a.provider.toLowerCase()).filter(Boolean))
  ).sort();
  const filteredSyncAccounts = syncProvider
    ? mfsAccounts.filter((a) => a.provider.toLowerCase() === syncProvider)
    : mfsAccounts;

  const {
    data,
    isLoading,
    isFetching,
    refetch,
  } = useGetUpstreamHistoryEntriesQuery(
    {
      search: search.trim() || undefined,
      operator: operator || undefined,
      direction: direction || undefined,
      mfs_account_id: mfsFilter ? Number(mfsFilter) : undefined,
      page,
      limit,
    },
    { skip: !isAdmin }
  );

  const [syncHistory, { isLoading: syncing }] = useSyncUpstreamHistoryEntriesMutation();

  const entries: UpstreamHistoryEntry[] = data?.entries ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const incomingCount = entries.filter((e) => !isOutgoing(e.direction)).length;
  const outgoingCount = entries.filter((e) => isOutgoing(e.direction)).length;
  const pageVolume = entries.reduce((sum, e) => sum + (e.amount || 0), 0);

  const handleSync = async (overrideTrxId?: string) => {
    const trx = (overrideTrxId ?? syncTrxId).trim();
    try {
      const res = await syncHistory({
        mfs_account_id: syncSimId ? Number(syncSimId) : 0,
        provider: syncProvider || undefined,
        trxid: trx || undefined,
        limit: 50,
      }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "Panel history synced",
          body: `Fetched ${res.synced_count} item(s) across ${res.accounts_synced} SIM(s) and saved to local cache.`,
        })
      );
      if (trx) {
        setSearch(trx);
      }
      setPage(1);
      refetch();
    } catch (err: unknown) {
      const msg =
        typeof err === "object" && err !== null && "data" in err
          ? (err as { data?: { error?: string } }).data?.error
          : undefined;
      dispatch(
        pushToast({
          tone: "danger",
          title: "Panel sync failed",
          body: msg || "Could not fetch history from upstream aggregator.",
        })
      );
    }
  };

  const copyTrx = (trx: string) => {
    navigator.clipboard?.writeText(trx);
    dispatch(pushToast({ tone: "success", title: "Copied", body: trx }));
  };

  if (!isAdmin) {
    return (
      <div className="p-6">
        <EmptyState
          icon={<Icon.Shield width={22} height={22} />}
          title="Admin access required"
          body="Only administrators can view upstream aggregator panel history."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Panel History"
        description="Transaction history synced from upstream aggregator panels and webhooks, indexed by TrxID."
        action={
          <Button variant="secondary" onClick={() => refetch()} disabled={isFetching}>
            <Icon.Search width={14} height={14} className={cn(isFetching && "animate-pulse")} />
            {isFetching ? "Refreshing…" : "Refresh"}
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Cached Entries"
          value={String(total)}
          footnote="Saved by unique TrxID"
          icon={<Icon.Doc width={16} height={16} />}
        />
        <StatCard
          label="Page Volume"
          value={formatBDT(pageVolume)}
          footnote={`Showing ${entries.length} row(s)`}
          tone="violet"
          icon={<Icon.Receipt width={16} height={16} />}
        />
        <StatCard
          label="Incoming (Page)"
          value={String(incomingCount)}
          footnote="Credit / Cash-in"
          tone="emerald"
          icon={<Icon.Check width={16} height={16} />}
        />
        <StatCard
          label="Outgoing (Page)"
          value={String(outgoingCount)}
          footnote="Debit / Send money"
          tone="amber"
          icon={<Icon.Alert width={16} height={16} />}
        />
      </div>

      {/* Sync from Upstream Panel */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="w-full md:w-44">
            <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
              MFS Channel
            </label>
            <Select
              value={syncProvider}
              onChange={(e) => {
                setSyncProvider(e.target.value);
                setSyncSimId("");
              }}
            >
              <option value="">All MFS</option>
              {syncProviders.map((p) => (
                <option key={p} value={p}>
                  {p.toUpperCase()}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
              Sync SIM / MFS Account
            </label>
            <Select
              value={syncSimId}
              onChange={(e) => setSyncSimId(e.target.value)}
            >
              <option value="">
                {syncProvider ? `All active ${syncProvider.toUpperCase()} SIMs` : "All active approved SIMs"}
              </option>
              {filteredSyncAccounts.map((acc) => (
                <option key={acc.id} value={String(acc.id)}>
                  {acc.provider.toUpperCase()} · {acc.number} ({acc.account_type})
                </option>
              ))}
            </Select>
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-[11.5px] font-medium text-slate-600">
              Optional TrxID (leave empty for latest 50)
            </label>
            <Input
              value={syncTrxId}
              onChange={(e) => setSyncTrxId(e.target.value)}
              placeholder="e.g. DLF4UREF6C"
            />
          </div>
          <Button onClick={() => void handleSync()} disabled={syncing}>
            <Icon.Plug width={14} height={14} />
            {syncing ? "Syncing…" : "Sync from Panel"}
          </Button>
        </div>
      </Card>

      {/* Filters & Table */}
      <Card>
        <CardHeader
          title="Synced Panel Transactions"
          subtitle="Checked locally first before querying /api/gateway/history"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search TrxID, MSISDN, counterparty…"
                className="w-56"
              />
              <Select
                value={operator}
                onChange={(e) => {
                  setOperator(e.target.value);
                  setPage(1);
                }}
                className="w-32"
              >
                <option value="">All MFS</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="rocket">Rocket</option>
              </Select>
              <Select
                value={direction}
                onChange={(e) => {
                  setDirection(e.target.value);
                  setPage(1);
                }}
                className="w-36"
              >
                <option value="">All Directions</option>
                <option value="in">Incoming</option>
                <option value="out">Outgoing</option>
              </Select>
              <Select
                value={mfsFilter}
                onChange={(e) => {
                  setMfsFilter(e.target.value);
                  setPage(1);
                }}
                className="w-44"
              >
                <option value="">All SIMs</option>
                {mfsAccounts.map((acc) => (
                  <option key={acc.id} value={String(acc.id)}>
                    {acc.number} ({acc.provider})
                  </option>
                ))}
              </Select>
            </div>
          }
        />

        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading panel history…
          </div>
        ) : entries.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Icon.Doc width={20} height={20} />}
              title={search.trim() ? `No cached match for "${search.trim()}"` : "No cached panel history yet"}
              body={
                search.trim()
                  ? "Not found in local cache. Sync from the upstream panel to check live SIM history."
                  : "Click 'Sync from Panel' above or wait for payment verifications / webhooks to populate this table."
              }
              action={
                search.trim() ? (
                  <Button
                    variant="primary"
                    onClick={() => void handleSync(search.trim())}
                    disabled={syncing}
                  >
                    {syncing ? "Syncing…" : `Sync "${search.trim()}" from Panel`}
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-2.5">TrxID</th>
                  <th className="px-4 py-2.5">Operator / Type</th>
                  <th className="px-4 py-2.5">SIM (MSISDN)</th>
                  <th className="px-4 py-2.5">Counterparty</th>
                  <th className="px-4 py-2.5">Direction</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5 text-right">Balance After</th>
                  <th className="px-4 py-2.5">Source</th>
                  <th className="px-4 py-2.5">Panel Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((entry) => {
                  const outgoing = isOutgoing(entry.direction);
                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => copyTrx(entry.txn_id)}
                          className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[12px] font-semibold text-slate-900 hover:text-brand-600"
                          title="Copy TrxID"
                        >
                          {entry.txn_id}
                          <Icon.Copy width={12} height={12} className="text-slate-400" />
                        </button>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-800 uppercase">
                          {entry.operator || "—"}
                          {entry.account_type ? (
                            <span className="ml-1 text-[11px] font-normal lowercase text-slate-500">
                              ({entry.account_type})
                            </span>
                          ) : null}
                        </div>
                        {entry.txn_type && (
                          <div className="text-[11px] text-slate-500">{entry.txn_type}</div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[12px] text-slate-700">
                        {entry.msisdn || "—"}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[12px] text-slate-600">
                        {entry.counterparty || "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge
                          className={
                            outgoing
                              ? "bg-amber-50 text-amber-700"
                              : "bg-emerald-50 text-emerald-700"
                          }
                        >
                          {entry.direction || (outgoing ? "out" : "in")}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-slate-900">
                        {formatBDT(entry.amount)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-[12px] text-slate-600">
                        {entry.balance_after > 0 ? formatBDT(entry.balance_after) : "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge className="bg-slate-100 text-slate-600">
                          {entry.source || "api"}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-[12px] text-slate-500">
                        {formatTime(entry.upstream_created_at, entry.updated_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-[12px] text-slate-600">
            <span>
              Page {page} of {totalPages} ({total} total)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
