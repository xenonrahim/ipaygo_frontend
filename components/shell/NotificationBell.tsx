"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { usePermissions } from "@/store/hooks";
import {
  useClearUserNotificationsMutation,
  useGetUserNotificationsQuery,
  useMarkAllUserNotificationsReadMutation,
  useMarkUserNotificationReadMutation,
} from "@/store/apiSlice";
import { useDismiss } from "@/lib/useDismiss";
import { Icon } from "@/components/ui/Icons";
import { EmptyState } from "@/components/ui/primitives";
import { cn, timeAgo } from "@/lib/cn";

const TONE = {
  success: { chip: "bg-emerald-50 text-emerald-600", Ico: Icon.Check },
  info: { chip: "bg-brand-50 text-brand-600", Ico: Icon.Info },
  warning: { chip: "bg-amber-50 text-amber-600", Ico: Icon.Alert },
  danger: { chip: "bg-rose-50 text-rose-600", Ico: Icon.Alert },
} as const;

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { user } = usePermissions();
  const { data } = useGetUserNotificationsQuery(undefined, {
    skip: !user,
    pollingInterval: 8000,
  });
  const [markRead] = useMarkUserNotificationReadMutation();
  const [markAllRead] = useMarkAllUserNotificationsReadMutation();
  const [clearAll] = useClearUserNotificationsMutation();

  const notices = data?.notifications ?? [];
  const unread = data?.unread_count ?? notices.filter((n) => !n.is_read).length;
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        className={cn(
          "relative flex h-9.5 w-9.5 cursor-pointer items-center justify-center rounded-lg border transition-all duration-150",
          open
            ? "border-brand-200 bg-brand-50 text-brand-700"
            : "border-line bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900"
        )}
      >
        <Icon.Bell width={18} height={18} />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white ring-2 ring-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 top-[calc(100%+10px)] z-50 w-[360px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-line bg-white shadow-pop"
          style={{ animation: "var(--animate-pop-in)" }}
        >
          <div className="flex items-center justify-between border-b border-line-soft px-4 py-3">
            <div className="flex items-center gap-2">
              <p className="text-[13.5px] font-semibold text-slate-900">Notifications</p>
              {unread > 0 && (
                <span className="rounded-full bg-brand-50 px-1.5 py-0.5 text-[11px] font-semibold text-brand-700">
                  {unread} new
                </span>
              )}
            </div>
            {notices.length > 0 && (
              <button
                onClick={() => void markAllRead()}
                className="cursor-pointer text-[12px] font-medium text-brand-600 transition-colors hover:text-brand-800"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[360px] overflow-y-auto">
            {notices.length === 0 ? (
              <EmptyState
                icon={<Icon.Inbox width={20} height={20} />}
                title="You're all caught up"
                body="Account and permission changes you make will show up here."
              />
            ) : (
              <ul className="divide-y divide-line-soft">
                {notices.map((n) => {
                  const tone = TONE[n.tone] ?? TONE.info;
                  return (
                    <li key={n.id}>
                      <button
                        onClick={() => {
                          if (!n.is_read) void markRead(n.id);
                          setOpen(false);
                          if (n.link) router.push(n.link);
                        }}
                        className={cn(
                          "flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50",
                          !n.is_read && "bg-brand-50/40"
                        )}
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
                            tone.chip
                          )}
                        >
                          <tone.Ico width={14} height={14} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-[13px] font-medium text-slate-900">
                              {n.title}
                            </span>
                            {!n.is_read && (
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                            )}
                          </span>
                          {n.body && (
                            <span className="mt-0.5 block text-[12.5px] leading-5 text-slate-500">
                              {n.body}
                            </span>
                          )}
                          <span className="mt-1 block text-[11.5px] text-slate-400">
                            {timeAgo(n.created_at)}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {notices.length > 0 && (
            <div className="border-t border-line-soft px-4 py-2.5">
              <button
                onClick={() => void clearAll()}
                className="cursor-pointer text-[12px] font-medium text-slate-500 transition-colors hover:text-rose-600"
              >
                Clear all
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
