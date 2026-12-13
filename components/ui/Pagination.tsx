"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icons";
import { cn } from "@/lib/cn";

/** Paginates a list client-side and resets to page 1 when inputs shrink. */
export function usePagination<T>(items: T[], pageSize = 8) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));

  // Clamp during render if the filtered list got shorter than the current page.
  const current = Math.min(page, pageCount);
  if (current !== page) setPage(current);

  const slice = useMemo(
    () => items.slice((current - 1) * pageSize, current * pageSize),
    [items, current, pageSize]
  );

  return {
    page: current,
    pageCount,
    pageSize,
    total: items.length,
    slice,
    setPage,
    from: items.length === 0 ? 0 : (current - 1) * pageSize + 1,
    to: Math.min(current * pageSize, items.length),
  };
}

function pages(page: number, count: number): (number | "…")[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const out: (number | "…")[] = [1];
  const lo = Math.max(2, page - 1);
  const hi = Math.min(count - 1, page + 1);
  if (lo > 2) out.push("…");
  for (let i = lo; i <= hi; i++) out.push(i);
  if (hi < count - 1) out.push("…");
  out.push(count);
  return out;
}

export function Pagination({
  page,
  pageCount,
  from,
  to,
  total,
  onChange,
  unit = "rows",
}: {
  page: number;
  pageCount: number;
  from: number;
  to: number;
  total: number;
  onChange: (p: number) => void;
  unit?: string;
}) {
  if (total === 0) return null;
  return (
    <div className="flex flex-col items-center justify-between gap-2 border-t border-line-soft px-3.5 py-2 sm:flex-row">
      <p className="text-[12.5px] text-slate-500">
        <span className="font-medium text-slate-900">{from}</span>–
        <span className="font-medium text-slate-900">{to}</span> of{" "}
        <span className="font-medium text-slate-900">{total}</span> {unit}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-1">
        <button
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Icon.ChevronRight width={15} height={15} className="rotate-180" />
        </button>

        {pages(page, pageCount).map((p, i) =>
          p === "…" ? (
            <span key={`e${i}`} className="px-1.5 text-[12.5px] text-slate-400">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onChange(p)}
              aria-current={p === page ? "page" : undefined}
              className={cn(
                "h-8 min-w-8 cursor-pointer rounded-lg px-2 text-[12.5px] font-medium transition-colors",
                p === page
                  ? "bg-brand-600 text-white"
                  : "border border-line text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              {p}
            </button>
          )
        )}

        <button
          onClick={() => onChange(page + 1)}
          disabled={page >= pageCount}
          aria-label="Next page"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-line text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Icon.ChevronRight width={15} height={15} />
        </button>
      </div>
    </div>
  );
}
