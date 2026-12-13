"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAppSelector } from "@/store/hooks";
import { Icon, Logo } from "@/components/ui/Icons";
import { Badge, Button, Card } from "@/components/ui/primitives";

const QUICK_LINKS = [
  {
    href: "/overview",
    label: "Control Console",
    description: "Open dashboard & live metrics",
    icon: Icon.Grid,
  },
  {
    href: "/login",
    label: "Sign in",
    description: "Authenticate to your account",
    icon: Icon.Lock,
  },
  {
    href: "/docs",
    label: "Developer Docs",
    description: "REST API & webhook reference",
    icon: Icon.Doc,
  },
  {
    href: "/demo",
    label: "Demo Payment",
    description: "Test checkout & MFS flow",
    icon: Icon.Card,
  },
] as const;

export default function NotFoundPage() {
  const pathname = usePathname();
  const router = useRouter();
  const { token, hydrated } = useAppSelector((s) => s.auth);
  const isAuthenticated = Boolean(hydrated && token);

  return (
    <div className="relative flex min-h-screen flex-col bg-canvas text-slate-900">
      {/* Subtle top radial accent matching landing page */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,_rgba(79,70,229,0.09),transparent_65%)]"
      />

      {/* Minimal Top Bar */}
      <header className="relative z-10 border-b border-line bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo className="h-8 w-8 rounded-[9px]" />
            <div className="leading-none">
              <span className="block text-[15px] font-semibold tracking-[-0.02em] text-slate-900">
                New Gateway
              </span>
              <span className="mt-0.5 block text-[11px] font-medium text-slate-400">
                Payment Infrastructure
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Link href="/docs">
              <Button variant="ghost" size="sm">
                Developers
              </Button>
            </Link>
            <Link href={isAuthenticated ? "/overview" : "/login"}>
              <Button variant="primary" size="sm">
                {isAuthenticated ? "Open Console" : "Sign in"}
                <Icon.ChevronRight width={14} height={14} />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main 404 Content */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-[580px] animate-[slide-up_0.28s_cubic-bezier(0.2,0.8,0.3,1)]">
          <Card className="overflow-hidden border-line bg-surface p-6 sm:p-9">
            <div className="flex flex-col items-center text-center">
              {/* Visual 404 Emblem */}
              <div className="relative mb-5 flex items-center justify-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-brand-200/80 bg-brand-50 text-brand-600 shadow-[0_6px_20px_-6px_rgba(79,70,229,0.28)]">
                  <Icon.Alert width={28} height={28} />
                </div>
                <span className="tnum -bottom-2 -right-3 absolute rounded-full border border-line bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 shadow-card">
                  404
                </span>
              </div>

              <Badge
                className="mb-3 bg-brand-50 text-brand-700 ring-brand-600/15"
                dot="bg-brand-600"
              >
                HTTP 404 · Page Not Found
              </Badge>

              <h1 className="text-[24px] font-bold tracking-[-0.025em] text-slate-900 sm:text-[28px]">
                We couldn&apos;t find that page
              </h1>

              <p className="mt-2.5 max-w-md text-[14px] leading-relaxed text-slate-600">
                The route you requested doesn&apos;t exist or may have been moved.
                Check the URL or jump back into the console below.
              </p>

              {pathname && (
                <div className="mt-4 inline-flex max-w-full items-center gap-2 rounded-lg border border-line-soft bg-sunken px-3 py-1.5 text-[12px] text-slate-600">
                  <span className="font-medium text-slate-400">Path:</span>
                  <code className="truncate font-mono text-[12px] font-medium text-slate-800">
                    {pathname}
                  </code>
                </div>
              )}

              {/* Primary Actions */}
              <div className="mt-7 flex w-full flex-wrap items-center justify-center gap-2.5">
                <Link href={isAuthenticated ? "/overview" : "/"}>
                  <Button
                    variant="primary"
                    icon={<Icon.Grid width={15} height={15} />}
                  >
                    {isAuthenticated ? "Back to Console" : "Go to Home"}
                  </Button>
                </Link>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => router.back()}
                  icon={
                    <Icon.ChevronRight
                      width={15}
                      height={15}
                      className="rotate-180"
                    />
                  }
                >
                  Go Back
                </Button>
              </div>
            </div>

            {/* Quick Navigation Grid */}
            <div className="mt-8 border-t border-line-soft pt-6">
              <p className="mb-3 text-center text-[11.5px] font-semibold uppercase tracking-[0.06em] text-slate-400">
                Popular destinations
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {QUICK_LINKS.map((item) => {
                  const ItemIcon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="group flex items-center gap-3 rounded-xl border border-line-soft bg-sunken/60 p-3 transition-all hover:border-brand-200 hover:bg-brand-50/40"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-slate-600 transition-colors group-hover:border-brand-200 group-hover:text-brand-600">
                        <ItemIcon width={16} height={16} />
                      </div>
                      <div className="min-w-0 flex-1 text-left">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[13px] font-semibold text-slate-900 group-hover:text-brand-700">
                            {item.label}
                          </span>
                          <Icon.ChevronRight
                            width={13}
                            height={13}
                            className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600"
                          />
                        </div>
                        <p className="truncate text-[11.5px] text-slate-500">
                          {item.description}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
