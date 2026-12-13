"use client";

import { useState } from "react";
import {
  useGetMFSProvidersQuery,
  type ChargeRates,
  type MFSProvider,
  type MFSType,
  type PartnerLimitItem,
} from "@/store/apiSlice";
import { MFS_PROVIDER_STYLE } from "@/components/ui/MfsAccountsCard";
import { Badge, Button, Card, CardHeader, Input, Skeleton } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

const PROVIDERS: MFSProvider[] = ["bkash", "nagad", "rocket"];
const TYPES: { code: MFSType; name: string; desc: string }[] = [
  { code: "personal", name: "Personal", desc: "Personal account" },
  { code: "merchant", name: "Merchant", desc: "Merchant account" },
  { code: "agent", name: "Agent", desc: "Agent account" },
];

export interface MfsRateRow extends ChargeRates {
  provider: MFSProvider;
  mfs_type: MFSType;
}

export function MfsRateMatrix({
  title,
  subtitle,
  rows,
  isLoading,
  canEdit,
  onSave,
  onReset,
  scopeKey,
  partnerLimits,
}: {
  title: string;
  subtitle: string;
  rows: MfsRateRow[];
  isLoading?: boolean;
  canEdit: boolean;
  onSave: (provider: MFSProvider, mfsType: MFSType, rates: ChargeRates) => Promise<void>;
  onReset?: (provider: MFSProvider, mfsType: MFSType) => Promise<void>;
  scopeKey: string;
  partnerLimits?: PartnerLimitItem[];
}) {
  const { data: providersData } = useGetMFSProvidersQuery();
  const providerMap = new Map(
    (providersData?.providers ?? []).map((p) => [p.code, p])
  );

  const limitMap = new Map(
    (partnerLimits ?? []).map((l) => [`${l.provider}:${l.mfs_type}`, l])
  );

  const [drafts, setDrafts] = useState<Record<string, ChargeRates>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [seenScope, setSeenScope] = useState(scopeKey);

  if (scopeKey !== seenScope) {
    setSeenScope(scopeKey);
    setDrafts({});
  }

  const getRates = (p: MFSProvider, t: MFSType): { rates: ChargeRates; saved: boolean } => {
    const key = `${p}:${t}`;
    const existing = rows.find((r) => r.provider === p && r.mfs_type === t);
    const base: ChargeRates = existing
      ? {
          deposit_charge_pct: existing.deposit_charge_pct,
          withdraw_charge_pct: existing.withdraw_charge_pct,
          deposit_commission_pct: existing.deposit_commission_pct,
          withdraw_commission_pct: existing.withdraw_commission_pct,
        }
      : {
          deposit_charge_pct: 0,
          withdraw_charge_pct: 0,
          deposit_commission_pct: 0,
          withdraw_commission_pct: 0,
        };
    return { rates: drafts[key] ?? base, saved: Boolean(existing) };
  };

  const setField = (
    p: MFSProvider,
    t: MFSType,
    field: keyof ChargeRates,
    val: string
  ) => {
    const key = `${p}:${t}`;
    const { rates } = getRates(p, t);
    const num = Math.max(0, Math.min(100, Number(val) || 0));
    setDrafts((prev) => ({
      ...prev,
      [key]: { ...rates, [field]: num },
    }));
  };

  const handleSave = async (p: MFSProvider, t: MFSType) => {
    const key = `${p}:${t}`;
    const { rates } = getRates(p, t);
    setBusyKey(key);
    try {
      await onSave(p, t, rates);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleReset = async (p: MFSProvider, t: MFSType) => {
    if (!onReset) return;
    const key = `${p}:${t}`;
    setBusyKey(key);
    try {
      await onReset(p, t);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-[15px] font-semibold text-slate-900">{title}</h2>
        <p className="text-[13px] text-slate-500">{subtitle}</p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="p-5">
              <Skeleton className="h-32 w-full" />
            </Card>
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          {PROVIDERS.map((p) => {
            const ps = MFS_PROVIDER_STYLE[p];
            const setting = providerMap.get(p);
            const configuredCount = TYPES.filter(
              (t) => getRates(p, t.code).saved
            ).length;

            return (
              <Card key={p} className="overflow-hidden">
                <CardHeader
                  title={
                    <div className="flex items-center gap-3">
                      {setting?.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={setting.logo_url}
                          alt={setting.name}
                          className="h-8 w-8 rounded-lg border border-line bg-white object-contain p-1"
                        />
                      ) : (
                        <span
                          className={cn(
                            "flex h-8 w-8 items-center justify-center rounded-lg text-[11px] font-bold uppercase ring-1 ring-inset",
                            ps.cls
                          )}
                        >
                          {ps.label.slice(0, 2)}
                        </span>
                      )}
                      <div className="flex items-center gap-2">
                        <span className="text-[15px] font-semibold text-slate-900">
                          {setting?.name || ps.label}
                        </span>
                        <Badge className={ps.cls} dot={ps.dot}>
                          Personal · Merchant · Agent
                        </Badge>
                      </div>
                    </div>
                  }
                  action={
                    <span className="text-[12px] font-medium text-slate-400">
                      {configuredCount}/3 configured
                    </span>
                  }
                />

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                        <th className="px-4 py-2.5">Channel Type</th>
                        <th className="px-3 py-2.5">Deposit Charge</th>
                        <th className="px-3 py-2.5">Withdraw Charge</th>
                        <th className="px-3 py-2.5">Deposit Comm</th>
                        <th className="px-3 py-2.5">Withdraw Comm</th>
                        <th className="px-4 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-soft">
                      {TYPES.map((t) => {
                        const key = `${p}:${t.code}`;
                        const { rates, saved } = getRates(p, t.code);
                        const limit = limitMap.get(key);
                        const depOver = limit ? rates.deposit_commission_pct > limit.deposit_commission_pct : false;
                        const wdOver = limit ? rates.withdraw_commission_pct > limit.withdraw_commission_pct : false;
                        const hasLimitErr = depOver || wdOver;
                        const dirty = Boolean(drafts[key]);
                        const busy = busyKey === key;

                        return (
                          <tr
                            key={key}
                            className={cn(
                              "transition-colors hover:bg-slate-50/80",
                              saved && "bg-emerald-50/25"
                            )}
                          >
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    "rounded-md px-2 py-1 text-[11.5px] font-semibold uppercase",
                                    saved
                                      ? "bg-emerald-100/80 text-emerald-800"
                                      : "bg-slate-100 text-slate-800"
                                  )}
                                >
                                  {t.name}
                                </span>
                                <span className="text-[12.5px] text-slate-500">{t.desc}</span>
                                {saved && (
                                  <span
                                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                                    title="Custom rate saved"
                                  />
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="relative w-[88px]">
                                <Input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="0.01"
                                  disabled={!canEdit}
                                  value={rates.deposit_charge_pct}
                                  onChange={(e) => setField(p, t.code, "deposit_charge_pct", e.target.value)}
                                  className="h-8.5 w-full pr-6 font-mono text-[13px]"
                                />
                                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-400">
                                  %
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="relative w-[88px]">
                                <Input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="0.01"
                                  disabled={!canEdit}
                                  value={rates.withdraw_charge_pct}
                                  onChange={(e) => setField(p, t.code, "withdraw_charge_pct", e.target.value)}
                                  className="h-8.5 w-full pr-6 font-mono text-[13px]"
                                />
                                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-400">
                                  %
                                </span>
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="relative w-[88px]">
                                <Input
                                  type="number"
                                  min="0"
                                  max={limit ? limit.deposit_commission_pct : 100}
                                  step="0.01"
                                  disabled={!canEdit}
                                  value={rates.deposit_commission_pct}
                                  onChange={(e) => setField(p, t.code, "deposit_commission_pct", e.target.value)}
                                  className={cn(
                                    "h-8.5 w-full pr-6 font-mono text-[13px]",
                                    depOver && "border-rose-400 bg-rose-50/40 text-rose-700 focus:border-rose-500"
                                  )}
                                />
                                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-400">
                                  %
                                </span>
                              </div>
                              {limit && (
                                <p className={cn("mt-0.5 text-[10px] font-medium", depOver ? "text-rose-600" : "text-slate-400")}>
                                  max {limit.deposit_commission_pct}%
                                </p>
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="relative w-[88px]">
                                <Input
                                  type="number"
                                  min="0"
                                  max={limit ? limit.withdraw_commission_pct : 100}
                                  step="0.01"
                                  disabled={!canEdit}
                                  value={rates.withdraw_commission_pct}
                                  onChange={(e) => setField(p, t.code, "withdraw_commission_pct", e.target.value)}
                                  className={cn(
                                    "h-8.5 w-full pr-6 font-mono text-[13px]",
                                    wdOver && "border-rose-400 bg-rose-50/40 text-rose-700 focus:border-rose-500"
                                  )}
                                />
                                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-400">
                                  %
                                </span>
                              </div>
                              {limit && (
                                <p className={cn("mt-0.5 text-[10px] font-medium", wdOver ? "text-rose-600" : "text-slate-400")}>
                                  max {limit.withdraw_commission_pct}%
                                </p>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right">
                              {canEdit ? (
                                <div className="flex items-center justify-end gap-1.5">
                                  <Button
                                    size="sm"
                                    variant={dirty ? "primary" : "secondary"}
                                    disabled={hasLimitErr}
                                    loading={busy}
                                    onClick={() => handleSave(p, t.code)}
                                  >
                                    Save
                                  </Button>
                                  {saved && onReset && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      disabled={busy}
                                      onClick={() => handleReset(p, t.code)}
                                      className="text-slate-400 hover:text-rose-600"
                                    >
                                      Clear
                                    </Button>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[12px] text-slate-400">Read only</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
