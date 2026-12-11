"use client";

import { useAppDispatch } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Button,
  Card,
  PageHeader,
  StatCard,
} from "@/components/ui/primitives";
import { Money, StatusPill } from "@/components/ui/preview";
import { SAMPLE_LINKS } from "@/lib/sampleData";

export default function PaymentLinksPage() {
  const dispatch = useAppDispatch();

  const totalClicks = SAMPLE_LINKS.reduce((s, l) => s + l.clicks, 0);
  const totalConv = SAMPLE_LINKS.reduce((s, l) => s + l.conversions, 0);

  const copy = (id: string) => {
    const url = `https://pay.gateway.local/l/${id}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    dispatch(pushToast({ tone: "success", title: "Link copied", body: url }));
  };

  return (
    <>
      <PageHeader
        title="Payment Links"
        description="Shareable checkout links — fixed price or open amount."
        action={<Button variant="primary" icon={<Icon.Plus width={16} height={16} />}>Create link</Button>}
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Active links" value={SAMPLE_LINKS.filter((l) => l.status === "ACTIVE").length} icon={<Icon.Link width={18} height={18} />} tone="brand" />
        <StatCard label="Total clicks" value={totalClicks.toLocaleString()} icon={<Icon.Trend width={18} height={18} />} tone="sky" />
        <StatCard label="Conversions" value={totalConv.toLocaleString()} icon={<Icon.Check width={18} height={18} />} tone="emerald" footnote={`${Math.round((totalConv / totalClicks) * 100)}% rate`} />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {SAMPLE_LINKS.map((l) => (
          <Card key={l.id} className="p-5 transition-shadow hover:shadow-pop">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon.Link width={18} height={18} />
                </span>
                <div>
                  <p className="text-[14px] font-semibold text-slate-900">{l.title}</p>
                  <p className="font-mono text-[11.5px] text-slate-500">/l/{l.id}</p>
                </div>
              </div>
              <StatusPill value={l.status} />
            </div>

            <div className="mt-4 flex items-end justify-between">
              <div>
                <p className="text-[11.5px] text-slate-400">Amount</p>
                <p className="text-[15px] font-semibold text-slate-900">
                  {l.amount === null ? "Open" : <Money amount={l.amount} />}
                </p>
              </div>
              <div className="flex gap-5 text-right">
                <div>
                  <p className="tnum text-[14px] font-semibold text-slate-900">{l.clicks.toLocaleString()}</p>
                  <p className="text-[11px] text-slate-400">clicks</p>
                </div>
                <div>
                  <p className="tnum text-[14px] font-semibold text-slate-900">{l.conversions}</p>
                  <p className="text-[11px] text-slate-400">paid</p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <Button size="sm" className="flex-1" icon={<Icon.Copy width={14} height={14} />} onClick={() => copy(l.id)}>
                Copy link
              </Button>
              <Button size="sm" variant="secondary" icon={<Icon.External width={14} height={14} />}>Open</Button>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
