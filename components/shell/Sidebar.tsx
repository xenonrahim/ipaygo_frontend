"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { toggleRail, toggleSidebar } from "@/store/uiSlice";
import { logout } from "@/store/authSlice";
import { visibleNav, SECTION_ORDER } from "@/lib/nav";
import { Icon, Logo } from "@/components/ui/Icons";
import { Avatar } from "@/components/ui/primitives";
import { cn, roleStyle } from "@/lib/cn";

export function Sidebar() {
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const { user, permissions } = useAppSelector((s) => s.auth);
  const { sidebarOpen, sidebarCollapsed } = useAppSelector((s) => s.ui);

  if (!user) return null;

  const items = visibleNav(permissions, user.role);
  const sections = SECTION_ORDER;
  const rs = roleStyle(user.role);
  const rail = sidebarCollapsed;

  const close = () => dispatch(toggleSidebar(false));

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
          rail ? "w-[72px]" : "w-[260px]",
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* Brand */}
        <div
          className={cn(
            "flex h-16 shrink-0 items-center border-b border-nav-line",
            rail ? "justify-center px-0" : "px-5"
          )}
        >
          <Link
            href="/overview"
            onClick={close}
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <Logo className="h-8 w-8 shrink-0 rounded-[9px]" />
            {!rail && (
              <span className="flex flex-col leading-none">
                <span className="text-[14.5px] font-semibold tracking-[-0.015em] text-slate-900">
                  New Gateway
                </span>
                <span className="mt-1 text-[11px] font-medium text-slate-400">
                  Control Console
                </span>
              </span>
            )}
          </Link>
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
                    const active =
                      pathname === item.href || pathname.startsWith(item.href + "/");
                    const Ico = Icon[item.icon];
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={close}
                          title={rail ? item.label : undefined}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "group relative flex items-center rounded-lg text-[13.5px] font-medium transition-all duration-150",
                            rail ? "h-10 justify-center" : "h-9.5 gap-2.5 px-2.5",
                            active
                              ? "bg-brand-50 text-brand-700"
                              : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                          )}
                        >
                          {active && (
                            <span className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-brand-600" />
                          )}
                          <Ico
                            width={18}
                            height={18}
                            className={cn(
                              "shrink-0 transition-colors",
                              active ? "text-brand-600" : "text-slate-400 group-hover:text-slate-600"
                            )}
                          />
                          {!rail && (
                            <span className="flex min-w-0 flex-1 items-center gap-1.5">
                              <span className="truncate">{item.label}</span>
                              {item.preview && (
                                <span
                                  title="Design preview — not wired to live data"
                                  className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                                />
                              )}
                            </span>
                          )}
                        </Link>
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
            <Avatar name={user.name} size="sm" color={rs.avatar} />
            {!rail && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-slate-900">
                  {user.name}
                </p>
                <p className="truncate text-[11.5px] text-slate-500">{rs.label}</p>
              </div>
            )}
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

          {/* Desktop rail toggle */}
          <button
            onClick={() => dispatch(toggleRail())}
            className={cn(
              "mt-2 hidden h-8 w-full cursor-pointer items-center rounded-lg text-[12.5px] font-medium text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-700 lg:flex",
              rail ? "justify-center" : "gap-2 px-2.5"
            )}
          >
            <Icon.ChevronRight
              width={16}
              height={16}
              className={cn("transition-transform duration-200", !rail && "rotate-180")}
            />
            {!rail && "Collapse"}
          </button>
        </div>
      </aside>
    </>
  );
}
