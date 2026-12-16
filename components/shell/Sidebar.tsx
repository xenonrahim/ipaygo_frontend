"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useGetTransactionsQuery, useGetUsersQuery } from "@/store/apiSlice";
import { useBrand } from "@/lib/useBrand";
import { toggleRail, toggleSidebar } from "@/store/uiSlice";
import { logout } from "@/store/authSlice";
import {
  visibleNav,
  SECTION_ORDER,
  isNavGroup,
  isHrefActive,
  type NavGroup,
  type NavLeaf,
} from "@/lib/nav";
import { useDismiss } from "@/lib/useDismiss";
import { Icon, Logo } from "@/components/ui/Icons";
import { Avatar } from "@/components/ui/primitives";
import { cn, roleStyle } from "@/lib/cn";

function NavLinkItem({
  item,
  active,
  rail,
  nested = false,
  disabled = false,
  badgeCount = 0,
  onNavigate,
}: {
  item: Omit<NavLeaf, "section">;
  active: boolean;
  rail: boolean;
  nested?: boolean;
  disabled?: boolean;
  badgeCount?: number;
  onNavigate: () => void;
}) {
  const Ico = Icon[item.icon];
  if (disabled) {
    return (
      <div
        aria-disabled="true"
        title={`${item.label} — Locked until KYC is verified`}
        className={cn(
          "group relative flex cursor-not-allowed select-none items-center rounded-lg font-medium text-slate-400 opacity-50",
          rail
            ? "h-10 justify-center"
            : nested
              ? "h-8.5 gap-2.5 px-2.5 text-[13px]"
              : "h-9.5 gap-2.5 px-2.5 text-[13.5px]"
        )}
      >
        <Ico
          width={nested ? 16 : 18}
          height={nested ? 16 : 18}
          className="shrink-0 text-slate-400"
        />
        {!rail && (
          <span className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="truncate">{item.label}</span>
            <Icon.Lock width={12} height={12} className="ml-auto shrink-0 text-slate-400" />
          </span>
        )}
      </div>
    );
  }
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={rail ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center rounded-lg font-medium transition-all duration-150",
        rail
          ? "h-10 justify-center"
          : nested
            ? "h-8.5 gap-2.5 px-2.5 text-[13px]"
            : "h-9.5 gap-2.5 px-2.5 text-[13.5px]",
        active
          ? "bg-brand-50 text-brand-700"
          : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
      )}
    >
      {active && !nested && (
        <span className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-brand-600" />
      )}
      <Ico
        width={nested ? 16 : 18}
        height={nested ? 16 : 18}
        className={cn(
          "shrink-0 transition-colors",
          active ? "text-brand-600" : "text-slate-400 group-hover:text-slate-600"
        )}
      />
      {!rail && (
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="truncate">{item.label}</span>
          {badgeCount > 0 ? (
            <span
              title={`${badgeCount} pending`}
              className="ml-auto inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[10px] font-semibold text-white"
            >
              {badgeCount > 99 ? "99+" : badgeCount}
            </span>
          ) : (
            item.preview && (
              <span
                title="Design preview — not wired to live data"
                className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
              />
            )
          )}
        </span>
      )}
    </Link>
  );
}

function NavDropdownGroup({
  group,
  pathname,
  rail,
  isOpen,
  onToggle,
  onOpenFlyout,
  flyoutOpen,
  badgeCounts,
  onNavigate,
}: {
  group: NavGroup;
  pathname: string;
  rail: boolean;
  isOpen: boolean;
  onToggle: () => void;
  onOpenFlyout: (e: React.MouseEvent<HTMLButtonElement>) => void;
  flyoutOpen: boolean;
  badgeCounts?: Record<string, number>;
  onNavigate: () => void;
}) {
  const Ico = Icon[group.icon];
  const hasActiveChild = group.children.some((c) => isHrefActive(pathname, c.href));
  const hasPreview = group.children.some((c) => c.preview);
  const groupBadgeCount = group.children.reduce(
    (sum, c) => sum + (badgeCounts?.[c.href] ?? 0),
    0
  );

  if (rail) {
    return (
      <button
        type="button"
        onClick={onOpenFlyout}
        title={group.label}
        aria-expanded={flyoutOpen}
        aria-haspopup="menu"
        className={cn(
          "group relative flex h-10 w-full cursor-pointer items-center justify-center rounded-lg transition-all duration-150",
          hasActiveChild || flyoutOpen
            ? "bg-brand-50 text-brand-700"
            : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
        )}
      >
        {hasActiveChild && (
          <span className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-brand-600" />
        )}
        <Ico
          width={18}
          height={18}
          className={cn(
            "shrink-0 transition-colors",
            hasActiveChild || flyoutOpen
              ? "text-brand-600"
              : "text-slate-400 group-hover:text-slate-600"
          )}
        />
      </button>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className={cn(
          "group relative flex h-9.5 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium transition-all duration-150",
          hasActiveChild
            ? "bg-slate-50/90 text-slate-900"
            : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
        )}
      >
        {hasActiveChild && !isOpen && (
          <span className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-brand-600" />
        )}
        <Ico
          width={18}
          height={18}
          className={cn(
            "shrink-0 transition-colors",
            hasActiveChild ? "text-brand-600" : "text-slate-400 group-hover:text-slate-600"
          )}
        />
        <span className="min-w-0 flex-1 truncate text-left">{group.label}</span>
        {groupBadgeCount > 0 && (
          <span
            title={`${groupBadgeCount} pending`}
            className="inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[10px] font-semibold text-white"
          >
            {groupBadgeCount > 99 ? "99+" : groupBadgeCount}
          </span>
        )}
        {!isOpen && hasPreview && groupBadgeCount === 0 && (
          <span
            title="Contains design preview pages"
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
          />
        )}
        <Icon.ChevronDown
          width={15}
          height={15}
          className={cn(
            "shrink-0 text-slate-400 transition-transform duration-200",
            isOpen && "rotate-180 text-slate-600"
          )}
        />
      </button>

      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-out",
          isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        )}
      >
        <div className="overflow-hidden">
          <ul className="ml-2.5 mt-0.5 space-y-0.5 border-l border-nav-line pl-1.5 pb-1">
            {group.children.map((child) => (
              <li key={child.href}>
                <NavLinkItem
                  item={child}
                  active={isHrefActive(pathname, child.href)}
                  rail={false}
                  nested
                  badgeCount={badgeCounts?.[child.href] ?? 0}
                  onNavigate={onNavigate}
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const { user, permissions } = useAppSelector((s) => s.auth);
  const { sidebarOpen, sidebarCollapsed } = useAppSelector((s) => s.ui);

  const items = visibleNav(permissions, user?.role);
  const sections = SECTION_ORDER;
  const rail = sidebarCollapsed;
  const { brand, isLoading: brandLoading } = useBrand();
  const canReadUsers =
    Boolean(user) &&
    (permissions.includes("users:read") || permissions.includes("agents:read"));
  const { data: usersData } = useGetUsersQuery(undefined, {
    skip: !canReadUsers,
  });
  const pendingAgentsCount = (usersData?.users ?? []).filter(
    (u) => u.role === "agent" && u.kyc_status === "pending"
  ).length;
  const canReadTransactions =
    Boolean(user) &&
    (user?.role === "admin" || permissions.includes("transactions:read"));
  const { data: pendingTxnData } = useGetTransactionsQuery(
    { status: "pending", limit: 1, offset: 0 },
    { skip: !canReadTransactions, pollingInterval: 30000 }
  );
  const pendingTxnsCount = pendingTxnData?.total ?? 0;
  const badgeCounts: Record<string, number> = {
    ...(pendingAgentsCount > 0 ? { "/agents": pendingAgentsCount } : {}),
    ...(pendingTxnsCount > 0 ? { "/transactions": pendingTxnsCount } : {}),
  };

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [flyout, setFlyout] = useState<{ group: NavGroup; top: number } | null>(null);

  const closeFlyout = () => setFlyout(null);
  const flyoutRef = useDismiss<HTMLDivElement>(Boolean(flyout), closeFlyout);

  if (!user) return null;

  const rs = roleStyle(user.role);
  const kycLocked = Boolean(
    user.role !== "admin" && user.kyc_status && user.kyc_status !== "verified"
  );
  const isAllowedWhileLocked = (href: string) =>
    href === "/overview" || href === "/account";
  const close = () => {
    setFlyout(null);
    dispatch(toggleSidebar(false));
  };

  const toggleGroup = (id: string, currentlyOpen: boolean) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !currentlyOpen }));
  };

  const handleOpenFlyout = (group: NavGroup, e: React.MouseEvent<HTMLButtonElement>) => {
    if (flyout?.group.id === group.id) {
      setFlyout(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setFlyout({ group, top: rect.top });
  };

  return (
    <>
      {/* Mobile scrim */}
      <div
        onClick={close}
        aria-hidden={!sidebarOpen}
        className={cn(
          "fixed inset-0 z-40 bg-slate-900/25 backdrop-blur-[2px] transition-opacity duration-200 lg:hidden",
          sidebarOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-nav-line bg-nav transition-[width,transform] duration-250 ease-out",
          rail ? "w-[68px]" : "w-[220px]",
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Brand */}
        <div
          className={cn(
            "flex h-16 shrink-0 items-center border-b border-nav-line",
            rail ? "justify-center px-2" : "justify-between gap-2 px-4"
          )}
        >
          <Link
            href="/overview"
            onClick={close}
            className="flex min-w-0 items-center gap-2.5 overflow-hidden"
          >
            {brand?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={brand.logo_url}
                alt={brand.brand_name || "Brand"}
                className="h-8 w-8 shrink-0 rounded-[9px] border border-line bg-white object-contain p-0.5"
              />
            ) : brandLoading ? (
              <span className="h-8 w-8 shrink-0 rounded-[9px] bg-slate-100" />
            ) : (
              <Logo className="h-8 w-8 shrink-0 rounded-[9px]" />
            )}
            {!rail && (
              <span className="flex min-w-0 flex-col leading-none">
                <span className="truncate text-[14.5px] font-semibold tracking-[-0.015em] text-slate-900">
                  {brand?.brand_name || (brandLoading ? " " : "New Gateway")}
                </span>
                <span className="mt-1 truncate text-[11px] font-medium text-slate-400">
                  {brand?.tagline || (brandLoading ? " " : "Control Console")}
                </span>
              </span>
            )}
          </Link>

          {!rail && (
            <>
              <button
                type="button"
                onClick={() => {
                  setFlyout(null);
                  dispatch(toggleRail());
                }}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
                className="hidden h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 lg:flex"
              >
                <Icon.ChevronRight width={16} height={16} className="rotate-180" />
              </button>
              <button
                type="button"
                onClick={close}
                title="Close navigation"
                aria-label="Close navigation"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-line bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 lg:hidden"
              >
                <Icon.X width={16} height={16} />
              </button>
            </>
          )}
        </div>

        {/* Navigation */}
        <nav className="nav-scroll flex-1 overflow-y-auto px-3 py-4">
          {sections.map((section) => {
            const group = items.filter((i) => i.section === section);
            if (!group.length) return null;
            return (
              <div key={section} className="mb-5 last:mb-0">
                {!rail && (
                  <p className="mb-1.5 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                    {section}
                  </p>
                )}
                {rail && <div className="mx-auto mb-2.5 h-px w-7 bg-nav-line" />}
                <ul className="space-y-0.5">
                  {group.map((item) => {
                    if (isNavGroup(item)) {
                      const hasActiveChild = item.children.some((c) =>
                        isHrefActive(pathname, c.href)
                      );
                      const isOpen = openGroups[item.id] ?? hasActiveChild;
                      return (
                        <li key={item.id}>
                          <NavDropdownGroup
                            group={item}
                            pathname={pathname}
                            rail={rail}
                            isOpen={isOpen}
                            onToggle={() => toggleGroup(item.id, isOpen)}
                            onOpenFlyout={(e) => handleOpenFlyout(item, e)}
                            flyoutOpen={flyout?.group.id === item.id}
                            badgeCounts={badgeCounts}
                            onNavigate={close}
                          />
                        </li>
                      );
                    }
                    return (
                      <li key={item.href}>
                        <NavLinkItem
                          item={item}
                          active={isHrefActive(pathname, item.href)}
                          rail={rail}
                          disabled={kycLocked && !isAllowedWhileLocked(item.href)}
                          badgeCount={badgeCounts[item.href] ?? 0}
                          onNavigate={close}
                        />
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {/* Session footer */}
        <div className="shrink-0 border-t border-nav-line p-3">
          <div
            className={cn(
              "flex items-center rounded-xl bg-nav-soft",
              rail ? "justify-center p-2" : "gap-2.5 p-2.5"
            )}
          >
            <Link
              href="/account"
              onClick={close}
              title={rail ? `${user.name} · Account` : undefined}
              className={cn(
                "flex min-w-0 items-center gap-2.5 rounded-lg transition-opacity hover:opacity-85",
                !rail && "flex-1"
              )}
            >
              <Avatar name={user.name} src={user.avatar_url} size="sm" color={rs.avatar} />
              {!rail && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-slate-900">
                    {user.name}
                  </p>
                  <p className="truncate text-[11.5px] text-slate-500">{rs.label}</p>
                </div>
              )}
            </Link>
            {!rail && (
              <button
                onClick={() => dispatch(logout())}
                title="Sign out"
                aria-label="Sign out"
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white hover:text-rose-600"
              >
                <Icon.Logout width={16} height={16} />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Collapsed rail flyout menu */}
      {rail && flyout && (
        <div
          ref={flyoutRef}
          role="menu"
          style={{
            top: Math.min(flyout.top, typeof window !== "undefined" ? window.innerHeight - 200 : flyout.top),
            animation: "var(--animate-pop-in)",
          }}
          className="fixed left-[80px] z-50 w-56 rounded-xl border border-line bg-white p-1.5 shadow-pop"
        >
          <p className="px-2.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400">
            {flyout.group.label}
          </p>
          <ul className="space-y-0.5">
            {flyout.group.children.map((child) => {
              const active = isHrefActive(pathname, child.href);
              const ChildIcon = Icon[child.icon];
              return (
                <li key={child.href}>
                  <Link
                    href={child.href}
                    onClick={() => {
                      closeFlyout();
                      close();
                    }}
                    className={cn(
                      "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors",
                      active
                        ? "bg-brand-50 text-brand-700"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    )}
                  >
                    <ChildIcon
                      width={16}
                      height={16}
                      className={active ? "text-brand-600" : "text-slate-400"}
                    />
                    <span className="truncate">{child.label}</span>
                    {child.preview && (
                      <span
                        title="Design preview — not wired to live data"
                        className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                      />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
