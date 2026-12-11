"use client";

import { useMemo, useState } from "react";
import { useAppSelector } from "@/store/hooks";
import { Icon } from "@/components/ui/Icons";
import {
  Avatar,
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
import { roleStyle, timeAgo } from "@/lib/cn";

const TABS = ["All", "COMPLETED", "PENDING", "PROCESSING", "FAILED", "REFUNDED"] as const;
const METHODS = ["bKash", "Nagad", "Rocket", "Upay", "Card"];

export default function PaymentsPage() {
  const feed = useAppSelector((s) => s.live.feed);
  const lastId = useAppSelector((s) => s.live.lastId);
  const [tab, setTab] = useState<(typeof TABS)[number]>("All");
  const [method, setMethod] = useState("");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return feed.filter(
      (p) =>
        (tab === "All" || p.status === tab) &&
        (!method || p.method === method) &&
        (!q || p.customer.toLowerCase().includes(q) || p.id.toLowerCase().includes(q))
    );
  }, [feed, tab, method, query]);

  const pg = usePagination(filtered, 8);
  const ms = roleStyle("merchant");

  const volume = feed.filter((p) => p.status === "COMPLETED").reduce((s, p) => s + p.amount, 0);
  const pending = feed.filter((p) => p.status === "PENDING").length;

  return (
    <>
      <PageHeader
        title="Payments"
        description="Incoming payments across every connected method, streaming in real time."
        action={
          <div className="flex items-center gap-2">
            <LiveToggle />
            <Button variant="primary" icon={<Icon.Plus width={16} height={16} />}>
              New payment
            </Button>
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Collected" value={<Money amount={volume} />} icon={<Icon.Card width={18} height={18} />} tone="emerald" footnote={`${feed.length} total`} />
        <StatCard label="Awaiting" value={pending} icon={<Icon.Receipt width={18} height={18} />} tone="amber" footnote="Pending confirmation" />
        <StatCard label="Methods live" value={4} icon={<Icon.Plug width={18} height={18} />} tone="brand" />
      </div>

      <Card>
        <Toolbar>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-sunken p-1">
            {TABS.map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-all ${
                  tab === t ? "bg-white text-slate-900 shadow-card" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {t === "All" ? "All" : t[0] + t.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Select value={method} onChange={(e) => setMethod(e.target.value)} className="w-[130px]">
              <option value="">All methods</option>
              {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </Select>
            <div className="relative flex-1 sm:w-[220px]">
              <Icon.Search width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search payments…"
                className="h-9.5 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
              />
            </div>
          </div>
        </Toolbar>

        {pg.total === 0 ? (
          <EmptyState icon={<Icon.Card width={20} height={20} />} title="No payments here" body="Nothing matches this filter yet." />
        ) : (
          <ul className="divide-y divide-line-soft">
            {pg.slice.map((p) => (
              <li
                key={p.id}
                className={`flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70 ${
                  p.id === lastId ? "bg-emerald-50/50" : ""
                }`}
                style={p.id === lastId ? { animation: "var(--animate-slide-up)" } : undefined}
              >
                <Avatar name={p.customer} size="sm" color={ms.avatar} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium text-slate-900">{p.customer}</p>
                  <p className="truncate font-mono text-[11.5px] text-slate-500">{p.id} · {p.method}</p>
                </div>
                <div className="hidden text-right sm:block">
                  <Money amount={p.amount} className="text-[14px]" />
                  <p className="text-[11.5px] text-slate-400">{timeAgo(p.date)}</p>
                </div>
                <StatusPill value={p.status} />
              </li>
            ))}
          </ul>
        )}

        <Pagination {...pg} onChange={pg.setPage} unit="payments" />
      </Card>
    </>
  );
}
