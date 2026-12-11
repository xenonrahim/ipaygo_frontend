"use client";

import { useMemo, useState } from "react";
import { useAppSelector } from "@/store/hooks";
import { Icon } from "@/components/ui/Icons";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Select,
  StatCard,
} from "@/components/ui/primitives";
import { Money, StatusPill, Toolbar } from "@/components/ui/preview";
import { Pagination, usePagination } from "@/components/ui/Pagination";
import { LiveToggle } from "@/components/shell/LiveEngine";
import { timeAgo } from "@/lib/cn";

const METHODS = ["bKash", "Nagad", "Rocket", "Upay", "Card"];
const STATUSES = ["COMPLETED", "PENDING", "PROCESSING", "FAILED", "REFUNDED"];

export default function TransactionsPage() {
  const feed = useAppSelector((s) => s.live.feed);
  const lastId = useAppSelector((s) => s.live.lastId);

  const [status, setStatus] = useState("");
  const [method, setMethod] = useState("");
  const [range, setRange] = useState("all");
  const [query, setQuery] = useState("");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Reference "now" from the newest event in the feed, so the filter stays a
    // pure function of its inputs (feed is newest-first).
    const now = feed.length ? new Date(feed[0].date).getTime() : 0;
    const cutoff =
      range === "24h" ? now - 864e5 : range === "7d" ? now - 7 * 864e5 : 0;
    return feed.filter(
      (p) =>
        (!status || p.status === status) &&
        (!method || p.method === method) &&
        (!cutoff || new Date(p.date).getTime() >= cutoff) &&
        (!q ||
          p.id.toLowerCase().includes(q) ||
          p.customer.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q))
    );
  }, [feed, status, method, range, query]);

  const pg = usePagination(rows, 10);

  const completed = feed.filter((p) => p.status === "COMPLETED");
  const volume = completed.reduce((s, p) => s + p.amount, 0);
  const fees = completed.reduce((s, p) => s + p.fee, 0);

  const resetFilters = () => {
    setStatus(""); setMethod(""); setRange("all"); setQuery("");
  };
  const filtersActive = !!(status || method || query || range !== "all");

  return (
    <>
      <PageHeader
        title="Transactions"
        description="Every payment attempt flowing through the gateway, updating live."
        action={
          <div className="flex items-center gap-2">
            <LiveToggle />
            <Button icon={<Icon.Download width={16} height={16} />}>Export CSV</Button>
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Settled volume" value={<Money amount={volume} />} icon={<Icon.Trend width={18} height={18} />} tone="emerald" footnote="Completed only" />
        <StatCard label="Transactions" value={feed.length} icon={<Icon.Receipt width={18} height={18} />} tone="brand" />
        <StatCard label="Fees collected" value={<Money amount={fees} />} icon={<Icon.Card width={18} height={18} />} tone="violet" />
        <StatCard label="Success rate" value={`${Math.round((completed.length / (feed.length || 1)) * 100)}%`} icon={<Icon.Check width={18} height={18} />} tone="sky" />
      </div>

      <Card>
        <Toolbar>
          <div className="relative flex-1 lg:max-w-[260px]">
            <Icon.Search width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID, customer, email…"
              className="h-9.5 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={range} onChange={(e) => setRange(e.target.value)} className="w-[120px]">
              <option value="all">All time</option>
              <option value="24h">Last 24h</option>
              <option value="7d">Last 7 days</option>
            </Select>
            <Select value={method} onChange={(e) => setMethod(e.target.value)} className="w-[125px]">
              <option value="">All methods</option>
              {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-[135px]">
              <option value="">All status</option>
              {STATUSES.map((s) => <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>)}
            </Select>
            {filtersActive && (
              <Button size="sm" variant="ghost" onClick={resetFilters} icon={<Icon.X width={14} height={14} />}>
                Clear
              </Button>
            )}
          </div>
        </Toolbar>

        {pg.total === 0 ? (
          <EmptyState icon={<Icon.Search width={20} height={20} />} title="No matching transactions" body="Adjust the filters to see more." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-5 py-2.5">Transaction</th>
                  <th className="px-5 py-2.5">Customer</th>
                  <th className="px-5 py-2.5">Method</th>
                  <th className="px-5 py-2.5 text-right">Amount</th>
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5 text-right">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {pg.slice.map((p) => (
                  <tr
                    key={p.id}
                    className={`transition-colors hover:bg-slate-50/70 ${p.id === lastId ? "bg-emerald-50/50" : ""}`}
                  >
                    <td className="px-5 py-3 font-mono text-[12.5px] text-slate-900">{p.id}</td>
                    <td className="px-5 py-3">
                      <p className="text-[13px] font-medium text-slate-900">{p.customer}</p>
                      <p className="text-[12px] text-slate-500">{p.email}</p>
                    </td>
                    <td className="px-5 py-3"><Badge>{p.method}</Badge></td>
                    <td className="px-5 py-3 text-right">
                      <Money amount={p.amount} />
                      <p className="text-[11.5px] text-slate-400">fee <Money amount={p.fee} /></p>
                    </td>
                    <td className="px-5 py-3"><StatusPill value={p.status} /></td>
                    <td className="px-5 py-3 text-right text-[12px] text-slate-500">{timeAgo(p.date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination {...pg} onChange={pg.setPage} unit="transactions" />
      </Card>
    </>
  );
}
