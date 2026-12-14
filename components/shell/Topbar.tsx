"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { toggleRail, toggleSidebar } from "@/store/uiSlice";
import { logout } from "@/store/authSlice";
import { findNavMatch } from "@/lib/nav";
import { useDismiss } from "@/lib/useDismiss";
import { Icon } from "@/components/ui/Icons";
import { NotificationBell } from "@/components/shell/NotificationBell";
import { Avatar, Badge } from "@/components/ui/primitives";
import { cn, roleStyle } from "@/lib/cn";

function UserMenu() {
  const [open, setOpen] = useState(false);
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  if (!user) return null;
  const rs = roleStyle(user.role);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          "flex h-9.5 cursor-pointer items-center gap-2 rounded-lg border pl-1 pr-1.5 transition-all duration-150 sm:pr-2",
          open
            ? "border-brand-200 bg-brand-50"
            : "border-line bg-white hover:bg-slate-50"
        )}
      >
        <Avatar name={user.name} src={user.avatar_url} size="sm" color={rs.avatar} className="h-7.5 w-7.5" />
        <span className="hidden min-w-0 flex-col items-start leading-none sm:flex">
          <span className="max-w-[140px] truncate text-[12.5px] font-semibold text-slate-900">
            {user.name}
          </span>
          <span className="mt-0.5 text-[11px] text-slate-500">{rs.label}</span>
        </span>
        <Icon.ChevronDown
          width={15}
          height={15}
          className={cn(
            "text-slate-400 transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <div
          className="absolute right-0 top-[calc(100%+10px)] z-50 w-64 overflow-hidden rounded-xl border border-line bg-white shadow-pop"
          style={{ animation: "var(--animate-pop-in)" }}
        >
          <div className="flex items-center gap-3 border-b border-line-soft px-4 py-3.5">
            <Avatar name={user.name} src={user.avatar_url} color={rs.avatar} />
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-semibold text-slate-900">
                {user.name}
              </p>
              <p className="truncate text-[12px] text-slate-500">{user.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 px-4 py-2.5">
            <Badge className={rs.badge} dot={rs.dot}>
              {rs.label}
            </Badge>
            {user.upstream_member_id && (
              <span
                title="Upstream Panel ID"
                className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-200"
              >
                Panel #{user.upstream_member_id}
              </span>
            )}
          </div>

          <div className="border-t border-line-soft p-1.5">
            <Link
              href="/account"
              onClick={() => setOpen(false)}
              className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <Icon.Settings width={16} height={16} className="text-slate-400" />
              Account settings
            </Link>
            <button
              onClick={() => dispatch(logout())}
              className="flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-rose-600 transition-colors hover:bg-rose-50"
            >
              <Icon.Logout width={16} height={16} />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function HeaderBalance() {
  const user = useAppSelector((s) => s.auth.user);
  if (!user) return null;
  const available = Number(user.balance ?? 0);

  return (
    <Link
      href="/transactions"
      title={`Balance: ৳${available.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
      className="flex h-9.5 items-center gap-2 rounded-lg border border-line bg-white px-2.5 text-[12.5px] font-semibold text-slate-900 transition-colors hover:bg-slate-50"
    >
      <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
      <span className="hidden text-[11.5px] font-medium text-slate-500 sm:inline">Balance</span>
      <span className="tnum font-mono text-[13px] font-bold text-slate-900">
        ৳{available.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </span>
    </Link>
  );
}

export function Topbar() {
  const dispatch = useAppDispatch();
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const collapsed = useAppSelector((s) => s.ui.sidebarCollapsed);
  const canSearch = useAppSelector(
    (s) =>
      s.auth.permissions.includes("users:read") ||
      s.auth.permissions.includes("agents:read")
  );

  const current = findNavMatch(pathname);
  const isNested = Boolean(
    current && pathname !== current.href && pathname.startsWith(current.href + "/")
  );
  const nestedSegment = isNested && current
    ? decodeURIComponent(pathname.slice(current.href.length + 1).split("/")[0] ?? "")
    : "";
  const nestedLabel = nestedSegment
    ? /^\d+$/.test(nestedSegment)
      ? `#${nestedSegment}`
      : nestedSegment
          .replace(/^\d+-/, "")
          .split("-")
          .filter(Boolean)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ")
    : "";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/directory?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-line bg-white/85 px-4 backdrop-blur-md sm:px-6">
      <button
        onClick={() => dispatch(toggleSidebar())}
        aria-label="Open navigation"
        className="flex h-9.5 w-9.5 cursor-pointer items-center justify-center rounded-lg border border-line text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 lg:hidden"
      >
        <Icon.Menu width={18} height={18} />
      </button>

      {collapsed && (
        <button
          onClick={() => dispatch(toggleRail())}
          title="Expand sidebar"
          aria-label="Expand sidebar"
          className="hidden h-9.5 w-9.5 cursor-pointer items-center justify-center rounded-lg border border-line text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 lg:flex"
        >
          <Icon.Menu width={18} height={18} />
        </button>
      )}

      {/* Mobile back button on nested pages */}
      {isNested && current && (
        <Link
          href={current.href}
          aria-label={`Back to ${current.label}`}
          className="flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-lg border border-line text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 md:hidden"
        >
          <Icon.ChevronRight width={16} height={16} className="rotate-180" />
        </Link>
      )}

      {/* Mobile page title */}
      <span className="min-w-0 truncate text-[14px] font-semibold text-slate-900 md:hidden">
        {isNested && nestedLabel ? nestedLabel : current?.label ?? "Overview"}
      </span>

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 md:flex">
        {isNested && current && (
          <Link
            href={current.href}
            title={`Back to ${current.label}`}
            className="mr-1 inline-flex h-7 items-center gap-1 rounded-md border border-line bg-white px-2 text-[12px] font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
          >
            <Icon.ChevronRight width={13} height={13} className="rotate-180 text-slate-400" />
            Back
          </Link>
        )}
        <span className="text-[13px] text-slate-400">Console</span>
        {current?.parentLabel && (
          <>
            <Icon.ChevronRight width={14} height={14} className="text-slate-300" />
            <span className="truncate text-[13px] text-slate-400">
              {current.parentLabel}
            </span>
          </>
        )}
        <Icon.ChevronRight width={14} height={14} className="text-slate-300" />
        {isNested && current ? (
          <>
            <Link
              href={current.href}
              className="truncate text-[13px] text-slate-500 transition-colors hover:text-slate-900"
            >
              {current.label}
            </Link>
            {nestedLabel && (
              <>
                <Icon.ChevronRight width={14} height={14} className="text-slate-300" />
                <span className="truncate text-[13px] font-medium text-slate-900">
                  {nestedLabel}
                </span>
              </>
            )}
          </>
        ) : (
          <span className="truncate text-[13px] font-medium text-slate-900">
            {current?.label ?? "Overview"}
          </span>
        )}
      </nav>

      <div className="flex-1" />

      {canSearch && (
        <form onSubmit={submit} className="relative hidden sm:block">
          <Icon.Search
            width={16}
            height={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search directory…"
            aria-label="Search directory"
            className="h-9.5 w-[150px] rounded-lg border border-line bg-slate-50/70 pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all duration-200 hover:border-slate-300 md:w-[200px] md:focus:w-[260px] focus:border-brand-500 focus:bg-white focus:shadow-ring focus:outline-none"
          />
        </form>
      )}

      <HeaderBalance />

      <NotificationBell />

      <span className="hidden h-6 w-px bg-line sm:block" />

      <UserMenu />
    </header>
  );
}
