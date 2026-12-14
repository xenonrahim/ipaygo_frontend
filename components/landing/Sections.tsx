import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icons";
import { Button, Card } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { FLOWS, PLATFORM, RISK_CONTROLS, SOLUTIONS } from "./content";

function Section({
  id,
  title,
  desc,
  white,
  children,
}: {
  id: string;
  title: string;
  desc: string;
  white?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} className={cn("scroll-mt-16", white && "border-y border-line bg-white")}>
      <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 sm:py-18">
        <h2 className="text-[24px] font-semibold leading-tight tracking-[-0.02em] text-slate-900 sm:text-[28px]">
          {title}
        </h2>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">{desc}</p>
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

export function Solutions() {
  return (
    <Section
      id="solutions"
      title="Solutions by industry"
      desc="One deposit and payout API, applied to the way your platform moves money."
    >
      <div className="grid gap-4 md:grid-cols-2">
        {SOLUTIONS.map((item) => (
          <Card key={item.title} className="p-6">
            <div className="flex items-start gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                <item.icon width={20} height={20} />
              </span>
              <div className="min-w-0">
                <h3 className="text-[17px] font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-slate-600">{item.desc}</p>
                <ul className="mt-4 space-y-2">
                  {item.points.map((point) => (
                    <li key={point} className="flex gap-2 text-[13.5px] leading-relaxed text-slate-600">
                      <Icon.Check width={15} height={15} className="mt-1 shrink-0 text-brand-600" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>
        ))}
      </div>
      <p className="mt-5 text-[13px] leading-relaxed text-slate-500">
        Available only to businesses that hold the licences required where they and their customers
        are located.
      </p>
    </Section>
  );
}

export function HowItWorks() {
  return (
    <Section
      id="how-it-works"
      white
      title="How deposits and payouts work"
      desc="Both directions follow three steps and use the same account balance."
    >
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        {FLOWS.map((flow) => (
          <div key={flow.title}>
            <div className="flex items-center gap-3 border-b border-line pb-4">
              <flow.icon width={20} height={20} className="shrink-0 text-brand-600" />
              <div>
                <h3 className="text-[17px] font-semibold text-slate-900">{flow.title}</h3>
                <p className="text-[13.5px] text-slate-500">{flow.desc}</p>
              </div>
            </div>
            <ol className="mt-5">
              {flow.steps.map((step, i) => (
                <li key={step.title} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < flow.steps.length - 1 && (
                    <span aria-hidden="true" className="absolute bottom-0 left-3.5 top-7 w-px bg-line" />
                  )}
                  <span className="tnum flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[12.5px] font-semibold text-brand-700">
                    {i + 1}
                  </span>
                  <div className="pt-0.5">
                    <h4 className="text-[14.5px] font-semibold text-slate-900">{step.title}</h4>
                    <p className="mt-0.5 text-[13.5px] leading-relaxed text-slate-600">{step.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </Section>
  );
}

export function RiskControls() {
  return (
    <Section
      id="risk"
      title="Built-in controls for high-risk payments"
      desc="Gaming, trading, and betting platforms face more fraud attempts and disputes. These checks come with the gateway."
    >
      <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {RISK_CONTROLS.map((control) => (
          <div key={control.title} className="flex gap-3.5">
            <control.icon width={20} height={20} className="mt-0.5 shrink-0 text-brand-600" />
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">{control.title}</h3>
              <p className="mt-1 text-[13.5px] leading-relaxed text-slate-600">{control.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

export function Platform() {
  return (
    <Section
      id="platform"
      white
      title="Run it all from one console"
      desc="Manage wallets, rates, agents, and API access in the same place."
    >
      <div className="grid gap-x-10 sm:grid-cols-2">
        {PLATFORM.map((item) => (
          <div key={item.title} className="flex gap-3.5 border-t border-line py-5">
            <item.icon width={20} height={20} className="mt-0.5 shrink-0 text-brand-600" />
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-1 text-[13.5px] leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

export function IntegrateCta() {
  return (
    <section className="mx-auto w-full max-w-[1200px] px-4 py-14 sm:px-6">
      <div className="flex flex-col items-start justify-between gap-6 rounded-xl bg-brand-900 p-6 sm:p-10 md:flex-row md:items-center">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-white sm:text-[26px]">
            Try a payment before you integrate
          </h2>
          <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-brand-200">
            Walk through the demo checkout, then follow the cURL, Node.js, and PHP examples in the docs.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href="/demo">
            <Button variant="secondary">Try demo payment</Button>
          </Link>
          <Link
            href="/docs"
            className="inline-flex h-9.5 items-center rounded-lg border border-white/30 px-3.5 text-[13.5px] font-medium text-white transition-colors hover:bg-white/10"
          >
            Read the docs
          </Link>
        </div>
      </div>
    </section>
  );
}
