"use client";

import { useState } from "react";
import { useAppDispatch } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useDeleteUserMFSChargeMutation,
  useGetUserMFSChargesQuery,
  useUpsertUserMFSChargeMutation,
  useUpdateUserChargesMutation,
  type MFSProvider,
  type MFSType,
} from "@/store/apiSlice";
import type { User } from "@/store/authSlice";
import { MFS_PROVIDER_STYLE } from "@/components/ui/MfsAccountsCard";
import { Icon } from "@/components/ui/Icons";
import { Menu } from "@/components/ui/Menu";
import { Badge, Button, Card, CardHeader, Field, Input, Select } from "@/components/ui/primitives";

export function UserChargesCard({
  account,
  canEdit,
}: {
  account: User;
  canEdit: boolean;
}) {
  const dispatch = useAppDispatch();
  const [updateCharges, { isLoading }] = useUpdateUserChargesMutation();
  const { data: mfsData } = useGetUserMFSChargesQuery(account.id);
  const [upsertMFS, { isLoading: savingMFS }] = useUpsertUserMFSChargeMutation();
  const [deleteMFS] = useDeleteUserMFSChargeMutation();

  const [depCharge, setDepCharge] = useState(String(account.deposit_charge_pct ?? 0));
  const [wdCharge, setWdCharge] = useState(String(account.withdraw_charge_pct ?? 0));
  const [depComm, setDepComm] = useState(String(account.deposit_commission_pct ?? 0));
  const [wdComm, setWdComm] = useState(String(account.withdraw_commission_pct ?? 0));

  const [provider, setProvider] = useState<MFSProvider>("bkash");
  const [mfsType, setMfsType] = useState<MFSType>("p2p");
  const [mDepCharge, setMDepCharge] = useState("0");
  const [mWdCharge, setMWdCharge] = useState("0");
  const [mDepComm, setMDepComm] = useState("0");
  const [mWdComm, setMWdComm] = useState("0");

  const [seenId, setSeenId] = useState(account.id);
  if (account.id !== seenId) {
    setSeenId(account.id);
    setDepCharge(String(account.deposit_charge_pct ?? 0));
    setWdCharge(String(account.withdraw_charge_pct ?? 0));
    setDepComm(String(account.deposit_commission_pct ?? 0));
    setWdComm(String(account.withdraw_commission_pct ?? 0));
  }

  const mfsOverrides = mfsData?.charges ?? [];

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateCharges({
        id: account.id,
        deposit_charge_pct: Math.max(0, Math.min(100, Number(depCharge) || 0)),
        withdraw_charge_pct: Math.max(0, Math.min(100, Number(wdCharge) || 0)),
        deposit_commission_pct: Math.max(0, Math.min(100, Number(depComm) || 0)),
        withdraw_commission_pct: Math.max(0, Math.min(100, Number(wdComm) || 0)),
      }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "Fallback rates updated",
          body: `Charges & commissions saved for ${account.name}.`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Update failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  const saveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await upsertMFS({
        id: account.id,
        provider,
        mfs_type: mfsType,
        deposit_charge_pct: Math.max(0, Math.min(100, Number(mDepCharge) || 0)),
        withdraw_charge_pct: Math.max(0, Math.min(100, Number(mWdCharge) || 0)),
        deposit_commission_pct: Math.max(0, Math.min(100, Number(mDepComm) || 0)),
        withdraw_commission_pct: Math.max(0, Math.min(100, Number(mWdComm) || 0)),
      }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "MFS rate override saved",
          body: `${account.name} · ${MFS_PROVIDER_STYLE[provider].label} ${mfsType.toUpperCase()}`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Save failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  const removeOverride = async (p: MFSProvider, t: MFSType) => {
    try {
      await deleteMFS({ id: account.id, provider: p, mfs_type: t }).unwrap();
      dispatch(pushToast({ tone: "info", title: "Override removed", body: `${p} ${t.toUpperCase()}` }));
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Delete failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  return (
    <Card className="mb-6">
      <CardHeader
        title="Charges & commissions"
        subtitle="Set per-MFS & type overrides (e.g. bKash P2P, Nagad P2C) or fallback rates for this account."
      />

      {/* Fallback rates */}
      <form onSubmit={save} className="grid grid-cols-1 gap-4 border-b border-line-soft p-5 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <Field label="Fallback dep charge (%)">
          <Input type="number" min="0" max="100" step="0.01" disabled={!canEdit} value={depCharge} onChange={(e) => setDepCharge(e.target.value)} className="font-mono" />
        </Field>
        <Field label="Fallback wd charge (%)">
          <Input type="number" min="0" max="100" step="0.01" disabled={!canEdit} value={wdCharge} onChange={(e) => setWdCharge(e.target.value)} className="font-mono" />
        </Field>
        <Field label="Fallback dep comm (%)">
          <Input type="number" min="0" max="100" step="0.01" disabled={!canEdit} value={depComm} onChange={(e) => setDepComm(e.target.value)} className="font-mono" />
        </Field>
        <Field label="Fallback wd comm (%)">
          <Input type="number" min="0" max="100" step="0.01" disabled={!canEdit} value={wdComm} onChange={(e) => setWdComm(e.target.value)} className="font-mono" />
        </Field>
        {canEdit && (
          <Button type="submit" variant="secondary" loading={isLoading} className="w-full">
            Save fallback
          </Button>
        )}
      </form>

      {/* Per-MFS + Type overrides */}
      {canEdit && (
        <form onSubmit={saveOverride} className="grid grid-cols-2 gap-3 border-b border-line-soft bg-sunken/30 p-4 sm:grid-cols-4 lg:grid-cols-7 lg:items-end">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">Operator</label>
            <Select value={provider} onChange={(e) => setProvider(e.target.value as MFSProvider)}>
              <option value="bkash">bKash</option>
              <option value="nagad">Nagad</option>
              <option value="rocket">Rocket</option>
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">Type</label>
            <Select value={mfsType} onChange={(e) => setMfsType(e.target.value as MFSType)}>
              <option value="p2p">P2P</option>
              <option value="p2c">P2C</option>
              <option value="p2a">P2A</option>
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">Dep Charge %</label>
            <Input type="number" min="0" max="100" step="0.01" value={mDepCharge} onChange={(e) => setMDepCharge(e.target.value)} className="font-mono" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">Wd Charge %</label>
            <Input type="number" min="0" max="100" step="0.01" value={mWdCharge} onChange={(e) => setMWdCharge(e.target.value)} className="font-mono" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">Dep Comm %</label>
            <Input type="number" min="0" max="100" step="0.01" value={mDepComm} onChange={(e) => setMDepComm(e.target.value)} className="font-mono" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">Wd Comm %</label>
            <Input type="number" min="0" max="100" step="0.01" value={mWdComm} onChange={(e) => setMWdComm(e.target.value)} className="font-mono" />
          </div>
          <Button type="submit" variant="primary" loading={savingMFS} className="w-full">
            Save rule
          </Button>
        </form>
      )}

      {mfsOverrides.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                <th className="px-5 py-2">Operator &amp; Type</th>
                <th className="px-4 py-2 text-right">Dep Charge</th>
                <th className="px-4 py-2 text-right">Wd Charge</th>
                <th className="px-4 py-2 text-right">Dep Comm</th>
                <th className="px-4 py-2 text-right">Wd Comm</th>
                <th className="px-5 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {mfsOverrides.map((r) => {
                const ps = MFS_PROVIDER_STYLE[r.provider] ?? MFS_PROVIDER_STYLE.bkash;
                return (
                  <tr key={`${r.provider}-${r.mfs_type}`} className="hover:bg-slate-50/70">
                    <td className="px-5 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <Badge className={ps.cls} dot={ps.dot}>{ps.label}</Badge>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase text-slate-600">
                          {r.mfs_type}
                        </span>
                      </div>
                    </td>
                    <td className="tnum px-4 py-2.5 text-right font-mono text-[13px]">{r.deposit_charge_pct}%</td>
                    <td className="tnum px-4 py-2.5 text-right font-mono text-[13px]">{r.withdraw_charge_pct}%</td>
                    <td className="tnum px-4 py-2.5 text-right font-mono text-[13px] text-emerald-700">{r.deposit_commission_pct}%</td>
                    <td className="tnum px-4 py-2.5 text-right font-mono text-[13px] text-emerald-700">{r.withdraw_commission_pct}%</td>
                    <td className="px-5 py-2.5 text-right">
                      {canEdit ? (
                        <Menu
                          label={`Actions for ${r.provider} ${r.mfs_type}`}
                          items={[
                            {
                              label: "Load into editor",
                              icon: <Icon.Edit width={15} height={15} />,
                              onClick: () => {
                                setProvider(r.provider);
                                setMfsType(r.mfs_type);
                                setMDepCharge(String(r.deposit_charge_pct));
                                setMWdCharge(String(r.withdraw_charge_pct));
                                setMDepComm(String(r.deposit_commission_pct));
                                setMWdComm(String(r.withdraw_commission_pct));
                              },
                            },
                            "divider",
                            {
                              label: "Remove override",
                              icon: <Icon.Alert width={15} height={15} />,
                              tone: "danger",
                              onClick: () => removeOverride(r.provider, r.mfs_type),
                            },
                          ]}
                        />
                      ) : (
                        <span className="text-[12px] text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
