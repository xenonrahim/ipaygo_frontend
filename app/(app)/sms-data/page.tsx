"use client";

import { useMemo, useState } from "react";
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
import { Money, Toolbar } from "@/components/ui/preview";
import { SAMPLE_SMS } from "@/lib/sampleData";
import { timeAgo } from "@/lib/cn";
import { Pagination, usePagination } from "@/components/ui/Pagination";

export default function SmsDataPage() {
  const matched = SAMPLE_SMS.filter((s) => s.matched).length;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SAMPLE_SMS.filter(
      (m) =>
        (!q ||
          m.sender.toLowerCase().includes(q) ||
          m.text.toLowerCase().includes(q) ||
          (m.trxId ?? "").toLowerCase().includes(q)) &&
        (filter === "" ||
          (filter === "matched" && m.matched) ||
          (filter === "unmatched" && !m.matched))
    );
  }, [query, filter]);

  const pg = usePagination(rows, 8);

  return (
    <>
      <PageHeader
        title="SMS Data"
        description="Incoming payment SMS captured from the gateway device, matched to transactions."
        action={<Button icon={<Icon.Download width={16} height={16} />}>Export</Button>}
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="SMS received" value={SAMPLE_SMS.length} icon={<Icon.Message width={18} height={18} />} tone="brand" />
        <StatCard label="Auto-matched" value={matched} icon={<Icon.Check width={18} height={18} />} tone="emerald" footnote={`${SAMPLE_SMS.length - matched} need review`} />
        <StatCard label="Parsed value" value={<Money amount={SAMPLE_SMS.reduce((s, m) => s + (m.amount ?? 0), 0)} />} icon={<Icon.Trend width={18} height={18} />} tone="violet" />
      </div>

      <Card>
        <Toolbar>
          <div className="relative flex-1 lg:max-w-[260px]">
            <Icon.Search width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search sender, text or TrxID…"
              className="h-9.5 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
            />
          </div>
          <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-[150px]">
            <option value="">All messages</option>
            <option value="matched">Matched</option>
            <option value="unmatched">Unmatched</option>
          </Select>
        </Toolbar>
        {pg.total === 0 ? (
          <EmptyState icon={<Icon.Message width={20} height={20} />} title="No messages found" body="Adjust the search or filter." />
        ) : (
        <ul className="divide-y divide-line-soft">
          {pg.slice.map((s) => (
            <li key={s.id} className="flex items-start gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                <Icon.Message width={15} height={15} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold text-slate-900">{s.sender}</span>
                  {s.matched ? (
                    <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-600/15" dot="bg-emerald-500">Matched</Badge>
                  ) : (
                    <Badge className="bg-amber-50 text-amber-700 ring-amber-600/15" dot="bg-amber-500">Unmatched</Badge>
                  )}
                  <span className="ml-auto text-[11.5px] text-slate-400">{timeAgo(s.at)}</span>
                </div>
                <p className="mt-1 text-[12.5px] leading-5 text-slate-600">{s.text}</p>
                {s.trxId && (
                  <p className="mt-1.5 flex gap-3 font-mono text-[11.5px] text-slate-500">
                    <span>TrxID: {s.trxId}</span>
                    {s.amount !== null && <span>Amount: ৳{s.amount.toLocaleString()}</span>}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
        )}
        <Pagination {...pg} onChange={pg.setPage} unit="messages" />
      </Card>
    </>
  );
}
