"use client";

import { useMemo, useState } from "react";
import { useAppDispatch } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import { Icon } from "@/components/ui/Icons";
import { Badge, Button, Card, EmptyState, PageHeader, Select, Switch } from "@/components/ui/primitives";
import { Toolbar } from "@/components/ui/preview";
import { SAMPLE_GATEWAYS } from "@/lib/sampleData";
import { cn } from "@/lib/cn";

const BRAND: Record<string, string> = {
  bkash: "bg-rose-500", nagad: "bg-orange-500", rocket: "bg-violet-600",
  upay: "bg-sky-500", card: "bg-emerald-600", stripe: "bg-indigo-500",
};

export default function GatewaysPage() {
  const dispatch = useAppDispatch();
  const [state, setState] = useState(() =>
    Object.fromEntries(SAMPLE_GATEWAYS.map((g) => [g.id, g.enabled]))
  );
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");

  const gateways = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SAMPLE_GATEWAYS.filter(
      (g) =>
        (!q || g.name.toLowerCase().includes(q) || g.tagline.toLowerCase().includes(q)) &&
        (filter === "" ||
          (filter === "enabled" && state[g.id]) ||
          (filter === "disabled" && !state[g.id]) ||
          (filter === "live" && g.mode === "Live") ||
          (filter === "sandbox" && g.mode === "Sandbox"))
    );
  }, [query, filter, state]);

  const toggle = (id: string, name: string) => {
    setState((s) => {
      const next = !s[id];
      dispatch(
        pushToast({
          tone: next ? "success" : "warning",
          title: next ? `${name} enabled` : `${name} disabled`,
        })
      );
      return { ...s, [id]: next };
    });
  };

  return (
    <>
      <PageHeader
        title="Gateways"
        description="Payment methods customers can pay with at checkout."
      />

      <Card className="mb-5">
        <Toolbar>
          <div className="relative flex-1 lg:max-w-[260px]">
            <Icon.Search width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search gateways…"
              className="h-9.5 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
            />
          </div>
          <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-[150px]">
            <option value="">All gateways</option>
            <option value="enabled">Enabled</option>
            <option value="disabled">Disabled</option>
            <option value="live">Live mode</option>
            <option value="sandbox">Sandbox</option>
          </Select>
        </Toolbar>
      </Card>

      {gateways.length === 0 ? (
        <EmptyState icon={<Icon.Plug width={20} height={20} />} title="No gateways match" body="Try a different search or filter." />
      ) : (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {gateways.map((g) => (
          <Card key={g.id} className="p-5 transition-shadow hover:shadow-pop">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <span className={cn("flex h-11 w-11 items-center justify-center rounded-xl text-[15px] font-bold text-white", BRAND[g.id])}>
                  {g.name[0]}
                </span>
                <div>
                  <p className="text-[14.5px] font-semibold text-slate-900">{g.name}</p>
                  <p className="text-[12px] text-slate-500">{g.tagline}</p>
                </div>
              </div>
              <Switch checked={!!state[g.id]} onChange={() => toggle(g.id, g.name)} label={g.name} />
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-line-soft pt-3">
              <Badge
                className={
                  g.mode === "Live"
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                    : "bg-amber-50 text-amber-700 ring-amber-600/15"
                }
                dot={g.mode === "Live" ? "bg-emerald-500" : "bg-amber-500"}
              >
                {g.mode}
              </Badge>
              <Button size="sm" variant="ghost" icon={<Icon.Settings width={14} height={14} />}>
                Configure
              </Button>
            </div>
          </Card>
        ))}
      </div>
      )}
    </>
  );
}
