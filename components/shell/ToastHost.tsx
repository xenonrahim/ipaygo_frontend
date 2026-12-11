"use client";

import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { dismissToast, type Toast } from "@/store/uiSlice";
import { Icon } from "@/components/ui/Icons";
import { cn } from "@/lib/cn";

const TONE = {
  success: { ring: "ring-emerald-200", chip: "bg-emerald-50 text-emerald-600", Icon: Icon.Check },
  info: { ring: "ring-brand-200", chip: "bg-brand-50 text-brand-600", Icon: Icon.Info },
  warning: { ring: "ring-amber-200", chip: "bg-amber-50 text-amber-600", Icon: Icon.Alert },
  danger: { ring: "ring-rose-200", chip: "bg-rose-50 text-rose-600", Icon: Icon.Alert },
} as const;

function ToastRow({ toast }: { toast: Toast }) {
  const dispatch = useAppDispatch();
  const tone = TONE[toast.tone];

  useEffect(() => {
    const t = setTimeout(() => dispatch(dismissToast(toast.id)), 4200);
    return () => clearTimeout(t);
  }, [dispatch, toast.id]);

  return (
    <div
      role="status"
      className={cn(
        "pointer-events-auto flex w-[340px] max-w-[calc(100vw-2rem)] items-start gap-3 rounded-xl bg-white p-3.5 shadow-pop ring-1",
        tone.ring
      )}
      style={{ animation: "var(--animate-slide-up)" }}
    >
      <span className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg", tone.chip)}>
        <tone.Icon width={14} height={14} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-medium text-slate-900">{toast.title}</p>
        {toast.body && (
          <p className="mt-0.5 text-[12.5px] leading-5 text-slate-500">{toast.body}</p>
        )}
      </div>
      <button
        onClick={() => dispatch(dismissToast(toast.id))}
        aria-label="Dismiss"
        className="-m-1 cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
      >
        <Icon.X width={14} height={14} />
      </button>
    </div>
  );
}

export function ToastHost() {
  const toasts = useAppSelector((s) => s.ui.toasts);
  if (!toasts.length) return null;

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[100] flex flex-col-reverse gap-2.5">
      {toasts.map((t) => (
        <ToastRow key={t.id} toast={t} />
      ))}
    </div>
  );
}
