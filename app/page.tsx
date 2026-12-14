"use client";

import Link from "next/link";
import { useAppSelector } from "@/store/hooks";
import { useGetHealthQuery } from "@/store/apiSlice";
import { useBrand } from "@/lib/useBrand";
import { Icon, Logo } from "@/components/ui/Icons";
import { Badge, Button, Card } from "@/components/ui/primitives";

export default function WelcomePage() {
  const { token, hydrated } = useAppSelector((s) => s.auth);
  const { brand, isLoading: brandLoading } = useBrand();
  const {
    data: health,
    isLoading: healthLoading,
    isError: healthError,
    isFetching: healthFetching,
    refetch: refetchHealth,
  } = useGetHealthQuery(undefined, { pollingInterval: 5000 });

  const isConnected = !healthError && health?.status === "ok";
  const isDisconnected = !healthLoading && !isConnected;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-slate-900">
      {/* Top Public Navigation */}
      <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            {brand?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={brand.logo_url}
                alt={brand.brand_name || "Brand"}
                className="h-8 w-8 rounded-[9px] border border-line bg-white object-contain p-0.5"
              />
            ) : brandLoading ? (
              <span className="h-8 w-8 rounded-[9px] bg-slate-100" />
            ) : (
              <Logo className="h-8 w-8 rounded-[9px]" />
            )}
            <div className="leading-none">
              <span className="block text-[15px] font-semibold tracking-[-0.02em] text-slate-900">
                {brand?.brand_name || (brandLoading ? "\u00A0" : "New Gateway")}
              </span>
              <span className="mt-0.5 block text-[11px] font-medium text-slate-400">
                {brand?.tagline || (brandLoading ? "\u00A0" : "Payment Infrastructure")}
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-[13.5px] font-medium text-slate-600 md:flex">
            <a href="#features" className="transition-colors hover:text-slate-900">
              Platform
            </a>
            <a href="#channels" className="transition-colors hover:text-slate-900">
              Channels
            </a>
            <Link href="/docs" className="transition-colors hover:text-brand-600">
              Developers
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link href="/demo">
              <Button
                variant="secondary"
                size="sm"
                icon={<Icon.Card width={14} height={14} />}
              >
                Demo Payment
              </Button>
            </Link>
            <Link href="/docs" className="md:hidden">
              <Button variant="ghost" size="sm">
                Developers
              </Button>
            </Link>
            {isDisconnected ? (
              <Button variant="secondary" size="sm" disabled>
                Not Connected
              </Button>
            ) : hydrated && token ? (
              <Link href="/overview">
                <Button variant="primary" size="sm">
                  Open Console
                  <Icon.ChevronRight width={14} height={14} />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm" disabled={healthLoading}>
                    Sign in
                  </Button>
                </Link>
                <Link href="/login">
                  <Button variant="primary" size="sm" disabled={healthLoading}>
                    Get started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-line bg-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(79,70,229,0.08),transparent_60%)]"
        />
        <div className="relative mx-auto max-w-[1200px] px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
              <Badge className="bg-brand-50 text-brand-700 ring-brand-600/15" dot="bg-brand-600">
                MFS Payment Gateway &amp; Ledger Console
              </Badge>
              {isDisconnected && (
                <Badge className="bg-rose-50 text-rose-700 ring-rose-600/20" dot="bg-rose-500">
                  Not Connected
                </Badge>
              )}
            </div>

            {isDisconnected && (
              <div className="mx-auto mb-6 flex max-w-xl flex-col items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-left sm:flex-row">
                <div>
                  <p className="text-[13px] font-semibold text-rose-800">
                    Network Issue
                  </p>
                  <p className="text-[12px] text-rose-700">
                    Unable to connect right now. Please check your network connection and try again.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={healthFetching}
                  onClick={() => refetchHealth()}
                  className="shrink-0"
                >
                  Retry
                </Button>
              </div>
            )}
            <h1 className="text-[30px] font-bold leading-[1.15] tracking-[-0.03em] text-slate-900 sm:text-[44px]">
              Unified MFS payments, agent settlements &amp; developer APIs
            </h1>
            <p className="mt-4 text-[15px] leading-relaxed text-slate-600 sm:text-[16.5px]">
              Accept bKash, Nagad, and Rocket payments with real-time ledger accounting,
              multi-tier partner &amp; agent commissions, and clean REST APIs built for merchants.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {isDisconnected ? (
                <Button variant="primary" disabled>
                  Not Connected
                </Button>
              ) : (
                <Link href={hydrated && token ? "/overview" : "/login"}>
                  <Button variant="primary" disabled={healthLoading}>
                    {hydrated && token ? "Go to Dashboard" : "Merchant Sign In"}
                    <Icon.ChevronRight width={15} height={15} />
                  </Button>
                </Link>
              )}
              <Link href="/demo">
                <Button
                  variant="secondary"
                  icon={<Icon.Card width={15} height={15} />}
                >
                  Try Demo Payment
                </Button>
              </Link>
              <Link href="/docs">
                <Button variant="secondary" icon={<Icon.Code width={15} height={15} />}>
                  Developer Docs
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: <Icon.Card width={18} height={18} />,
              title: "MFS Cash Points",
              desc: "Route Personal, Merchant, and Agent payments across bKash, Nagad, and Rocket accounts.",
            },
            {
              icon: <Icon.Receipt width={18} height={18} />,
              title: "Running Ledger",
              desc: "Every deposit, withdrawal, fee, and commission is tracked with exact running balances.",
            },
            {
              icon: <Icon.Hierarchy width={18} height={18} />,
              title: "Partner & Agent Network",
              desc: "Manage hierarchical agents, float transfers, credit limits, and KYC verification.",
            },
            {
              icon: <Icon.Code width={18} height={18} />,
              title: "Developer-First API",
              desc: "Clean JSON endpoints, sandbox credentials, IP whitelisting, and signed webhooks.",
            },
          ].map((f) => (
            <Card key={f.title} className="p-5">
              <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                {f.icon}
              </span>
              <h2 className="text-[14.5px] font-semibold text-slate-900">{f.title}</h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">{f.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Supported Channels + Developer CTA */}
      <section id="channels" className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-14 sm:px-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="flex flex-col justify-between gap-4 p-6">
            <div>
              <h2 className="text-[16px] font-semibold text-slate-900">
                Supported MFS channels
              </h2>
              <p className="mt-1 text-[13px] text-slate-500">
                Configurable per-channel fee &amp; commission matrices for every role.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge className="bg-pink-50 text-pink-700 ring-pink-600/15" dot="bg-pink-500">
                bKash · Personal / Merchant / Agent
              </Badge>
              <Badge className="bg-orange-50 text-orange-700 ring-orange-600/15" dot="bg-orange-500">
                Nagad · Personal / Merchant / Agent
              </Badge>
              <Badge className="bg-purple-50 text-purple-700 ring-purple-600/15" dot="bg-purple-500">
                Rocket · Personal / Merchant / Agent
              </Badge>
            </div>
          </Card>

          <Card className="flex flex-col justify-between gap-4 p-6">
            <div>
              <h2 className="text-[16px] font-semibold text-slate-900">
                Ready to integrate?
              </h2>
              <p className="mt-1 text-[13px] text-slate-500">
                Explore our REST API endpoints, cURL / Node.js / PHP examples, and webhook schemas.
              </p>
            </div>
            <div>
              <Link href="/docs">
                <Button variant="primary" size="sm" icon={<Icon.Code width={14} height={14} />}>
                  View Developer Docs
                  <Icon.ChevronRight width={14} height={14} />
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line bg-white py-6">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 text-[12px] text-slate-500 sm:px-6">
          <span>© 2026 {brand?.brand_name || "New Gateway"} · {brand?.tagline || "Control Console"}</span>
          <div className="flex items-center gap-4">
            <Link href="/demo" className="hover:text-slate-900">
              Demo Payment
            </Link>
            <Link href="/docs" className="hover:text-slate-900">
              Developers
            </Link>
            <Link href="/login" className="hover:text-slate-900">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
