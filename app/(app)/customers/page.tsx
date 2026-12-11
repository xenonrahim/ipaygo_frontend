"use client";

import { useMemo, useState } from "react";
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
import { Money, Toolbar } from "@/components/ui/preview";
import { Pagination, usePagination } from "@/components/ui/Pagination";
import { SAMPLE_CUSTOMERS } from "@/lib/sampleData";
import { formatDate, roleStyle } from "@/lib/cn";

export default function CustomersPage() {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("spent-desc");
  const cs = roleStyle("agent");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = SAMPLE_CUSTOMERS.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)
    );
    return [...list].sort((a, b) =>
      sort === "spent-desc"
        ? b.spent - a.spent
        : sort === "orders-desc"
        ? b.orders - a.orders
        : a.name.localeCompare(b.name)
    );
  }, [query, sort]);

  const pg = usePagination(rows, 8);

  const totalSpent = SAMPLE_CUSTOMERS.reduce((s, c) => s + c.spent, 0);
  const totalOrders = SAMPLE_CUSTOMERS.reduce((s, c) => s + c.orders, 0);

  return (
    <>
      <PageHeader
        title="Customers"
        description="People who have paid through your gateway, with lifetime value."
        action={<Button icon={<Icon.Download width={16} height={16} />}>Export</Button>}
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Customers" value={SAMPLE_CUSTOMERS.length} icon={<Icon.Users width={18} height={18} />} tone="brand" />
        <StatCard label="Lifetime value" value={<Money amount={totalSpent} />} icon={<Icon.Trend width={18} height={18} />} tone="emerald" />
        <StatCard label="Total orders" value={totalOrders} icon={<Icon.Receipt width={18} height={18} />} tone="violet" />
      </div>

      <Card>
        <Toolbar>
          <div className="relative flex-1 lg:max-w-[260px]">
            <Icon.Search width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search customers…"
              className="h-9.5 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
            />
          </div>
          <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-[170px]">
            <option value="spent-desc">Top spenders</option>
            <option value="orders-desc">Most orders</option>
            <option value="name">Name (A–Z)</option>
          </Select>
        </Toolbar>

        {rows.length === 0 ? (
          <EmptyState icon={<Icon.Users width={20} height={20} />} title="No customers found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-5 py-2.5">Customer</th>
                  <th className="px-5 py-2.5 text-right">Orders</th>
                  <th className="px-5 py-2.5 text-right">Spent</th>
                  <th className="px-5 py-2.5 text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {rows.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={c.name} size="sm" color={cs.avatar} />
                        <div>
                          <p className="text-[13.5px] font-medium text-slate-900">{c.name}</p>
                          <p className="text-[12px] text-slate-500">{c.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right tnum text-[13px] text-slate-700">{c.orders}</td>
                    <td className="px-5 py-3 text-right"><Money amount={c.spent} /></td>
                    <td className="px-5 py-3 text-right text-[12px] text-slate-500">{formatDate(c.joined)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination {...pg} onChange={pg.setPage} unit="customers" />
      </Card>
    </>
  );
}
