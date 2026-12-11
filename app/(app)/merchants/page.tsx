"use client";

import { useMemo, useState } from "react";
import { usePermissions } from "@/store/hooks";
import { useGetUsersQuery } from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
  StatCard,
} from "@/components/ui/primitives";
import { formatDate, roleStyle } from "@/lib/cn";
import { Pagination, usePagination } from "@/components/ui/Pagination";

export default function MerchantsPage() {
  const { user } = usePermissions();
  const [query, setQuery] = useState("");

  const { data, isLoading } = useGetUsersQuery({ role: "merchant" });

  const all = useMemo(() => data?.users ?? [], [data]);
  const merchants = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)
    );
  }, [all, query]);

  const pg = usePagination(merchants, 8);

  if (!user) return null;
  const ms = roleStyle("merchant");
  const active = all.filter((m) => m.is_active).length;

  return (
    <>
      <PageHeader
        title="Merchants"
        description="Merchant accounts connected to the gateway and their current status."
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="p-5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="mt-3 h-7 w-12" />
            </Card>
          ))
        ) : (
          <>
            <StatCard
              label="Total merchants"
              value={all.length}
              icon={<Icon.Store width={18} height={18} />}
              tone="amber"
            />
            <StatCard
              label="Active"
              value={active}
              icon={<Icon.Check width={18} height={18} />}
              tone="emerald"
              footnote={`${all.length - active} disabled`}
            />
            <StatCard
              label="Onboarded this scope"
              value={all.length}
              icon={<Icon.Users width={18} height={18} />}
              tone="brand"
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
          <ul className="divide-y divide-line-soft">
            {pg.slice.map((m) => (
              <li
                key={m.id}
                className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70"
              >
                <Avatar name={m.name} size="sm" color={ms.avatar} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium text-slate-900">
                    {m.name}
                  </p>
                  <p className="truncate text-[12px] text-slate-500">{m.email}</p>
                </div>
                <span className="hidden font-mono text-[12px] text-slate-400 sm:block">
                  #{m.id}
                </span>
                <span className="hidden text-[12px] text-slate-400 md:block">
                  {formatDate(m.created_at)}
                </span>
                <Badge
                  className={
                    m.is_active
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                      : "bg-rose-50 text-rose-700 ring-rose-600/15"
                  }
                  dot={m.is_active ? "bg-emerald-500" : "bg-rose-500"}
                >
                  {m.is_active ? "Active" : "Disabled"}
                </Badge>
              </li>
            ))}
          </ul>
        )}
        <Pagination {...pg} onChange={pg.setPage} unit="merchants" />
      </Card>
    </>
  );
}
