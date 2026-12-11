"use client";

import { usePermissions } from "@/store/hooks";
import { useGetUsersQuery } from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Card,
  CardHeader,
  PageHeader,
  Skeleton,
  StatCard,
} from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { SAMPLE_PAYMENTS, SAMPLE_METHODS } from "@/lib/sampleData";
import { cn, roleStyle } from "@/lib/cn";

const WEEK = [
  { day: "Mon", value: 18500 },
  { day: "Tue", value: 24200 },
  { day: "Wed", value: 15800 },
  { day: "Thu", value: 31000 },
  { day: "Fri", value: 27600 },
  { day: "Sat", value: 12400 },
  { day: "Sun", value: 20100 },
];

const ROLES = ["admin", "merchant", "partner", "agent"] as const;

export default function ReportsPage() {
  const { canReadUsers } = usePermissions();
  const { data, isLoading } = useGetUsersQuery(undefined, { skip: !canReadUsers });
  const users = data?.users ?? [];

  const maxWeek = Math.max(...WEEK.map((w) => w.value));
  const total = WEEK.reduce((s, w) => s + w.value, 0);

  // Method split (sample)
  const byMethod = SAMPLE_METHODS.map((m) => ({
    method: m,
    value: SAMPLE_PAYMENTS.filter((p) => p.method === m).reduce((s, p) => s + p.amount, 0),
  }));
  const methodTotal = byMethod.reduce((s, m) => s + m.value, 0) || 1;
  const METHOD_COLOR: Record<string, string> = {
    bKash: "bg-rose-500", Nagad: "bg-orange-500", Rocket: "bg-violet-500",
    Upay: "bg-sky-500", Card: "bg-emerald-500",
  };

  return (
    <>
      <PageHeader
        title="Reports"
        description="Account growth from the live directory, alongside a revenue preview."
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue (7d)" value={<Money amount={total} />} icon={<Icon.Trend width={18} height={18} />} tone="emerald" footnote="vs. last week" />
        <StatCard label="Avg. order value" value={<Money amount={Math.round(total / 48)} />} icon={<Icon.Card width={18} height={18} />} tone="brand" footnote="vs. last week" />
        <StatCard
          label="Live accounts"
          value={isLoading ? "—" : users.length}
          icon={<Icon.Users width={18} height={18} />}
          tone="sky"
          footnote="From gateway API"
        />
        <StatCard
          label="Active accounts"
          value={isLoading ? "—" : users.filter((u) => u.is_active).length}
          icon={<Icon.Check width={18} height={18} />}
          tone="violet"
          footnote="From gateway API"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Revenue bar chart (sample) */}
        <Card className="lg:col-span-3">
          <CardHeader title="Revenue this week" subtitle="Last 7 days" />
          <div className="p-5">
            <div className="flex h-56 items-end justify-between gap-3">
              {WEEK.map((w) => (
                <div key={w.day} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className="w-full rounded-t-lg bg-gradient-to-t from-brand-500 to-brand-400 transition-all duration-700 hover:from-brand-600 hover:to-brand-500"
                      style={{ height: `${(w.value / maxWeek) * 100}%` }}
                      title={`৳${w.value.toLocaleString()}`}
                    />
                  </div>
                  <span className="text-[11.5px] font-medium text-slate-500">{w.day}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Method split (sample) */}
        <Card className="lg:col-span-2">
          <CardHeader title="By payment method" subtitle="Last 7 days" />
          <div className="space-y-4 p-5">
            {byMethod.map((m) => {
              const pct = Math.round((m.value / methodTotal) * 100);
              return (
                <div key={m.method}>
                  <div className="mb-1.5 flex items-center justify-between text-[12.5px]">
                    <span className="flex items-center gap-2 font-medium text-slate-700">
                      <span className={cn("h-2 w-2 rounded-full", METHOD_COLOR[m.method])} />
                      {m.method}
                    </span>
                    <span className="text-slate-500"><Money amount={m.value} /> · {pct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-sunken">
                    <div className={cn("h-full rounded-full transition-all duration-700", METHOD_COLOR[m.method])} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Live account breakdown */}
      <Card className="mt-6">
        <CardHeader title="Accounts by role" subtitle="Live data from the gateway" />
        <div className="grid grid-cols-2 gap-px bg-line-soft sm:grid-cols-4">
          {ROLES.map((r) => {
            const s = roleStyle(r);
            const count = users.filter((u) => u.role === r).length;
            return (
              <div key={r} className="bg-white p-5">
                {isLoading ? (
                  <>
                    <Skeleton className="h-3.5 w-16" />
                    <Skeleton className="mt-2 h-6 w-8" />
                  </>
                ) : (
                  <>
                    <span className="flex items-center gap-2 text-[12.5px] font-medium text-slate-600">
                      <span className={cn("h-2 w-2 rounded-full", s.dot)} />
                      {s.label}
                    </span>
                    <p className="tnum mt-1.5 text-[24px] font-semibold tracking-[-0.02em] text-slate-900">{count}</p>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}
