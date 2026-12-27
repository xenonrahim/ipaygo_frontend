"use client";

import Link from "next/link";
import { useAppSelector } from "@/store/hooks";
import { useGetHealthQuery } from "@/store/apiSlice";
import { useBrand } from "@/lib/useBrand";
import { Icon, Logo } from "@/components/ui/Icons";
import { Button } from "@/components/ui/primitives";
import { CHANNELS, NAV } from "@/components/landing/content";
import { TelegramChatButton } from "@/components/landing/TelegramChatButton";
import {
  HowItWorks,
  IntegrateCta,
  Platform,
  RiskControls,
  Solutions,
} from "@/components/landing/Sections";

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

          <nav className="hidden items-center gap-6 text-[13.5px] font-medium text-slate-600 lg:flex">
            {NAV.map((item) => (
              <a key={item.href} href={item.href} className="transition-colors hover:text-slate-900">
                {item.label}
              </a>
            ))}
            <Link href="/docs" className="transition-colors hover:text-brand-600">
              Developers
            </Link>
          </nav>

          <div className="flex items-center gap-2">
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
                <Link href="/merchant/signup">
                  <Button variant="primary" size="sm" disabled={healthLoading}>
                    Get started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-line bg-white">
          <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 sm:py-20 lg:py-24">
            <div className="mx-auto max-w-3xl text-center">
              {isDisconnected && (
                <div
                  role="status"
                  className="mb-6 flex flex-col justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-left sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-[13px] font-semibold text-rose-800">Network Issue</p>
                    <p className="text-[12px] text-rose-700">
                      Unable to connect right now. Please check your network connection and try again.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    loading={healthFetching}
                    onClick={() => refetchHealth()}
                    className="shrink-0"
                  >
                    Retry
                  </Button>
                </div>
              )}
              <h1 className="text-balance text-[34px] font-bold leading-[1.1] tracking-[-0.03em] text-slate-900 sm:text-[48px]">
                Mobile banking deposits and payouts in one gateway
              </h1>
              <p className="mx-auto mt-5 max-w-xl text-[16px] leading-relaxed text-slate-600 sm:text-[17px]">
                Accept deposits and send payouts to mobile wallets through one API. Built for gaming,
                trading, forex, and sports platforms.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                {isDisconnected ? (
                  <Button variant="primary" disabled>
                    Not Connected
                  </Button>
                ) : (
                  <Link href={hydrated && token ? "/overview" : "/merchant/signup"}>
                    <Button variant="primary" disabled={healthLoading}>
                      {hydrated && token ? "Go to dashboard" : "Create merchant account"}
                      <Icon.ChevronRight width={15} height={15} />
                    </Button>
                  </Link>
                )}
                <Link href="/demo">
                  <Button icon={<Icon.Card width={15} height={15} />}>Try demo payment</Button>
                </Link>
              </div>
              <div className="mt-9 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[14px]">
                <span className="text-slate-500">Works with</span>
                {CHANNELS.map((channel) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={channel.name}
                    src={channel.logo}
                    alt={channel.name}
                    className={`w-auto object-contain ${channel.size}`}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        <Solutions />
        <HowItWorks />
        <RiskControls />
        <Platform />
        <IntegrateCta />
      </main>

      {/* Footer */}
      <footer className="border-t border-line bg-white py-6">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 text-[12px] text-slate-500 sm:px-6">
          <span>© 2026 {brand?.brand_name || "New Gateway"} · {brand?.tagline || "Payment Infrastructure"}</span>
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

      {hydrated && <TelegramChatButton />}
    </div>
  );
}
