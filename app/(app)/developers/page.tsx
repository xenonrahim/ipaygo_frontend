"use client";

import { useAppDispatch } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  PageHeader,
} from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

const KEYS = [
  { id: "live", label: "Live key", value: "pk_live_••••••••••••4821", mode: "Live", created: "2026-09-01" },
  { id: "test", label: "Test key", value: "pk_test_••••••••••••9f2a", mode: "Sandbox", created: "2026-09-01" },
];

const WEBHOOKS = [
  { url: "https://api.example.com/webhooks/gateway", events: ["payment.completed", "payment.failed"], active: true },
  { url: "https://hooks.slack.com/services/…", events: ["invoice.paid"], active: false },
];

export default function DevelopersPage() {
  const dispatch = useAppDispatch();

  const copy = (v: string) => {
    navigator.clipboard?.writeText(v).catch(() => {});
    dispatch(pushToast({ tone: "success", title: "Copied to clipboard" }));
  };

  return (
    <>
      <PageHeader
        title="Developers"
        description="API keys and webhooks for integrating the gateway with your systems."
        icon={<Icon.Code width={20} height={20} />}
      />

      <div className="space-y-6">
        <Card>
          <CardHeader
            title="API keys"
            subtitle="Authenticate server-side requests"
            action={<Button size="sm" icon={<Icon.Plus width={14} height={14} />}>Roll key</Button>}
          />
          <div className="divide-y divide-line-soft">
            {KEYS.map((k) => (
              <div key={k.id} className="flex items-center gap-4 px-5 py-4">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                  <Icon.Key width={16} height={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-[13.5px] font-medium text-slate-900">{k.label}</p>
                    <Badge className={k.mode === "Live" ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15" : "bg-amber-50 text-amber-700 ring-amber-600/15"}>
                      {k.mode}
                    </Badge>
                  </div>
                  <p className="mt-0.5 font-mono text-[12px] text-slate-500">{k.value}</p>
                </div>
                <Button size="sm" variant="ghost" icon={<Icon.Copy width={14} height={14} />} onClick={() => copy(k.value)}>
                  Copy
                </Button>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Webhooks"
            subtitle="Receive events as they happen"
            action={<Button size="sm" icon={<Icon.Plus width={14} height={14} />}>Add endpoint</Button>}
          />
          <div className="divide-y divide-line-soft">
            {WEBHOOKS.map((w) => (
              <div key={w.url} className="flex items-start gap-4 px-5 py-4">
                <span className={cn("mt-0.5 h-2 w-2 shrink-0 rounded-full", w.active ? "bg-emerald-500" : "bg-slate-300")} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-[12.5px] text-slate-900">{w.url}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {w.events.map((e) => (
                      <span key={e} className="rounded-md bg-sunken px-1.5 py-0.5 font-mono text-[11px] text-slate-600">{e}</span>
                    ))}
                  </div>
                </div>
                <Badge className={w.active ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15" : "bg-slate-100 text-slate-600 ring-slate-600/15"}>
                  {w.active ? "Active" : "Paused"}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
