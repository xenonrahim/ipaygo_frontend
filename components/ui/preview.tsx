"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icons";
import { cn } from "@/lib/cn";

/** Honest banner shown on pages whose backend endpoint doesn't exist yet. */
export function PreviewBanner({
  endpoint,
}: {
  endpoint?: string;
}) {
  return (
    <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
        <Icon.Info width={15} height={15} />
      </span>
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-amber-900">Design preview</p>
        <p className="mt-0.5 text-[12.5px] leading-5 text-amber-800">
          This screen shows the intended layout with sample data. It is not wired to a
          live gateway endpoint
          {endpoint ? (
            <>
              {" "}yet — add{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11.5px]">
                {endpoint}
              </code>{" "}
              on the backend to make it real.
            </>
          ) : (
            " yet."
          )}
        </p>
      </div>
    </div>
  );
}

/** Small colored money / status pill used across payment screens. */
export function Money({
  amount,
  currency = "৳",
  className,
}: {
  amount: number;
  currency?: string;
  className?: string;
}) {
  return (
    <span className={cn("tnum font-medium text-slate-900", className)}>
      {currency}
      {amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
    </span>
  );
}

const STATUS: Record<string, string> = {
  COMPLETED: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  PAID: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  PENDING: "bg-amber-50 text-amber-700 ring-amber-600/15",
  PROCESSING: "bg-sky-50 text-sky-700 ring-sky-600/15",
  FAILED: "bg-rose-50 text-rose-700 ring-rose-600/15",
  REFUNDED: "bg-slate-100 text-slate-600 ring-slate-600/15",
  CANCELLED: "bg-slate-100 text-slate-600 ring-slate-600/15",
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  EXPIRED: "bg-slate-100 text-slate-600 ring-slate-600/15",
};

export function StatusPill({ value }: { value: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset",
        STATUS[value] ?? "bg-slate-100 text-slate-600 ring-slate-600/15"
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {value[0] + value.slice(1).toLowerCase()}
    </span>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-line-soft p-4 lg:flex-row lg:items-center lg:justify-between">
      {children}
    </div>
  );
}
