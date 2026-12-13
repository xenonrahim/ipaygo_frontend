"use client";

import { useState } from "react";
import Link from "next/link";
import { useAppSelector } from "@/store/hooks";
import { useGetNoticesQuery } from "@/store/apiSlice";
import { Sidebar } from "@/components/shell/Sidebar";
import { Topbar } from "@/components/shell/Topbar";
import { ImpersonationBar } from "@/components/shell/ImpersonationBar";
import { Icon } from "@/components/ui/Icons";
import { cn } from "@/lib/cn";

const NOTICE_STYLE: Record<string, string> = {
  info: "border-sky-200 bg-sky-50 text-sky-900",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  danger: "border-rose-200 bg-rose-50 text-rose-900",
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const collapsed = useAppSelector((s) => s.ui.sidebarCollapsed);
  const user = useAppSelector((s) => s.auth.user);
  const { data: noticeData } = useGetNoticesQuery(undefined, { skip: !user });
  const [dismissedIds, setDismissedIds] = useState<number[]>([]);
  const activeNotices = (noticeData?.notices ?? []).filter((n) => !dismissedIds.includes(n.id));
  const kycBlocked =
    user && user.role !== "admin" && user.kyc_status && user.kyc_status !== "verified";

  return (
    <div className="min-h-screen overflow-x-clip bg-canvas">
      <Sidebar />
      <div
        className={cn(
          "flex min-h-screen min-w-0 flex-col transition-[padding] duration-250 ease-out",
          collapsed ? "lg:pl-[68px]" : "lg:pl-[220px]"
        )}
      >
        <ImpersonationBar />
        <Topbar />
        <main className="min-w-0 flex-1 px-3.5 py-4 sm:px-5 lg:px-6">
          <div
            className="mx-auto w-full min-w-0 max-w-[1280px]"
            style={{ animation: "var(--animate-fade-in)" }}
          >
            {activeNotices.length > 0 && (
              <div className="mb-4 space-y-2">
                {activeNotices.map((n) => (
                  <div
                    key={n.id}
                    className={cn(
                      "flex items-start justify-between gap-3 rounded-xl border px-4 py-3",
                      NOTICE_STYLE[n.tone] ?? NOTICE_STYLE.info
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      <Icon.Bell width={16} height={16} className="mt-0.5 shrink-0" />
                      <div className="text-[12.5px] leading-5">
                        <p className="font-semibold">{n.title}</p>
                        <p className="opacity-90">{n.message}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDismissedIds((prev) => [...prev, n.id])}
                      aria-label="Dismiss notice"
                      className="cursor-pointer rounded-md p-1 opacity-60 transition-opacity hover:opacity-100"
                    >
                      <Icon.X width={14} height={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {kycBlocked && (
              <div
                className={cn(
                  "mb-4 flex flex-col gap-2 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
                  user.kyc_status === "rejected"
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                )}
              >
                <div className="flex items-start gap-2.5">
                  <Icon.Alert width={17} height={17} className="mt-0.5 shrink-0" />
                  <div className="text-[12.5px] leading-5">
                    <p className="font-semibold">
                      {user.kyc_status === "rejected"
                        ? "KYC verification rejected"
                        : "KYC verification pending"}
                    </p>
                    <p className="opacity-90">
                      {user.kyc_status === "rejected"
                        ? user.kyc_note || "Please update and resubmit your KYC details for admin approval."
                        : "Your account is awaiting admin KYC verification. Transactions and MFS actions are locked until verified."}
                    </p>
                  </div>
                </div>
                <Link
                  href="/account"
                  className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-current/20 bg-white/80 px-3 text-[12px] font-semibold transition-colors hover:bg-white"
                >
                  {user.kyc_status === "rejected" ? "Resubmit KYC" : "View KYC"}
                </Link>
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
