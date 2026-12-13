"use client";

import { useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useGetMFSProvidersQuery,
  useUpsertMFSProviderMutation,
  type MFSProviderSetting,
} from "@/store/apiSlice";
import { MFS_PROVIDER_STYLE } from "@/components/ui/MfsAccountsCard";
import { formatBytes, optimizeFileToDataUrl } from "@/lib/image";
import { Drawer } from "@/components/ui/Drawer";
import { Icon } from "@/components/ui/Icons";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Skeleton,
  Switch,
} from "@/components/ui/primitives";

export default function MfsSettingsPage() {
  const dispatch = useAppDispatch();
  const { user, has } = usePermissions();
  const canEdit = has("roles:manage", "balance:manage");

  const { data, isLoading } = useGetMFSProvidersQuery();
  const [upsertProvider] = useUpsertMFSProviderMutation();

  const [drafts, setDrafts] = useState<Record<string, MFSProviderSetting>>({});
  const [savingCode, setSavingCode] = useState<string | null>(null);

  // Add new operator drawer
  const [addOpen, setAddOpen] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newLogo, setNewLogo] = useState("");
  const [newP2P, setNewP2P] = useState(true);
  const [newP2C, setNewP2C] = useState(true);
  const [newP2A, setNewP2A] = useState(true);
  const [adding, setAdding] = useState(false);

  if (!user) return null;

  const providers = data?.providers ?? [];
  const getDraft = (p: MFSProviderSetting): MFSProviderSetting => drafts[p.code] ?? p;

  const setField = <K extends keyof MFSProviderSetting>(
    p: MFSProviderSetting,
    key: K,
    val: MFSProviderSetting[K]
  ) => {
    const cur = getDraft(p);
    setDrafts((prev) => ({
      ...prev,
      [p.code]: { ...cur, [key]: val },
    }));
  };

  const handleFileUpload = async (p: MFSProviderSetting, file?: File | null) => {
    if (!file) return;
    try {
      const res = await optimizeFileToDataUrl(file, { maxBytes: 250 * 1024 });
      setField(p, "logo_url", res.dataUrl);
      if (res.wasOptimized) {
        dispatch(
          pushToast({
            tone: "info",
            title: "Logo optimized",
            body: `Compressed ${formatBytes(res.originalBytes)} → ${formatBytes(res.finalBytes)}`,
          })
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not process image.";
      dispatch(
        pushToast({
          tone: "danger",
          title: "Invalid logo",
          body: msg,
        })
      );
    }
  };

  const saveProvider = async (p: MFSProviderSetting) => {
    const row = getDraft(p);
    const fbMin = Number(row.min_amount ?? 10);
    const fbMax = Number(row.max_amount ?? 25000);
    const fbDaily = Number(row.daily_limit ?? 200000);
    setSavingCode(p.code);
    try {
      await upsertProvider({
        code: row.code,
        name: row.name,
        logo_url: row.logo_url,
        is_active: row.is_active,
        personal_enabled: row.personal_enabled ?? true,
        merchant_enabled: row.merchant_enabled ?? true,
        agent_enabled: row.agent_enabled ?? true,
        min_amount: fbMin,
        max_amount: fbMax,
        daily_limit: fbDaily,
        personal_min_amount: Number(row.personal_min_amount ?? fbMin),
        personal_max_amount: Number(row.personal_max_amount ?? fbMax),
        personal_daily_limit: Number(row.personal_daily_limit ?? fbDaily),
        merchant_min_amount: Number(row.merchant_min_amount ?? fbMin),
        merchant_max_amount: Number(row.merchant_max_amount ?? fbMax),
        merchant_daily_limit: Number(row.merchant_daily_limit ?? fbDaily),
        agent_min_amount: Number(row.agent_min_amount ?? fbMin),
        agent_max_amount: Number(row.agent_max_amount ?? fbMax),
        agent_daily_limit: Number(row.agent_daily_limit ?? fbDaily),
      }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "MFS setting saved",
          body: `${row.name} settings, channels and limits updated.`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(
        pushToast({
          tone: "danger",
          title: "Save failed",
          body: e?.data?.error ?? "Rejected.",
        })
      );
    } finally {
      setSavingCode(null);
    }
  };

  const handleAddOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCode.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
    if (!code || !newName.trim()) return;
    setAdding(true);
    try {
      await upsertProvider({
        code,
        name: newName.trim(),
        logo_url: newLogo.trim(),
        is_active: true,
        personal_enabled: newP2P,
        merchant_enabled: newP2C,
        agent_enabled: newP2A,
      }).unwrap();
      dispatch(pushToast({ tone: "success", title: "Operator added", body: newName.trim() }));
      setNewCode("");
      setNewName("");
      setNewLogo("");
      setNewP2P(true);
      setNewP2C(true);
      setNewP2A(true);
      setAddOpen(false);
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Failed", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setAdding(false);
    }
  };

  return (
    <>
      <PageHeader
        title="MFS Settings"
        description="Manage MFS operators (bKash, Nagad, Rocket), upload logos, toggle channels, and set default per-SIM limits."
        icon={<Icon.Card width={20} height={20} />}
        action={
          canEdit ? (
            <Button variant="primary" icon={<Icon.Plus width={16} height={16} />} onClick={() => setAddOpen(true)}>
              Add operator
            </Button>
          ) : undefined
        }
      />

      {isLoading ? (
        <Card className="p-5">
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {providers.map((p) => {
            const row = getDraft(p);
            const style =
              MFS_PROVIDER_STYLE[p.code as keyof typeof MFS_PROVIDER_STYLE] ?? {
                label: row.name,
                cls: "bg-slate-100 text-slate-700 ring-slate-600/15",
                dot: "bg-slate-500",
              };

            const fbMin = row.min_amount ?? 10;
            const fbMax = row.max_amount ?? 25000;
            const fbDaily = row.daily_limit ?? 200000;

            const channels = [
              {
                label: "Personal",
                enabledKey: "personal_enabled" as const,
                minKey: "personal_min_amount" as const,
                maxKey: "personal_max_amount" as const,
                dailyKey: "personal_daily_limit" as const,
              },
              {
                label: "Merchant",
                enabledKey: "merchant_enabled" as const,
                minKey: "merchant_min_amount" as const,
                maxKey: "merchant_max_amount" as const,
                dailyKey: "merchant_daily_limit" as const,
              },
              {
                label: "Agent",
                enabledKey: "agent_enabled" as const,
                minKey: "agent_min_amount" as const,
                maxKey: "agent_max_amount" as const,
                dailyKey: "agent_daily_limit" as const,
              },
            ];

            return (
              <Card key={p.code} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-soft bg-sunken/40 px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-white">
                      {row.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={row.logo_url}
                          alt={row.name}
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        <span className="text-[11px] font-bold uppercase text-slate-400">
                          {p.code}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Input
                          value={row.name}
                          disabled={!canEdit}
                          onChange={(e) => setField(p, "name", e.target.value)}
                          className="h-8 w-36 text-[13px] font-semibold"
                        />
                        <Badge className={style.cls} dot={style.dot}>
                          {p.code}
                        </Badge>
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-2.5 text-[11px]">
                          <label className="cursor-pointer font-medium text-brand-600 hover:underline">
                            Upload logo
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                void handleFileUpload(p, e.target.files?.[0]);
                                e.target.value = "";
                              }}
                            />
                          </label>
                          {row.logo_url && (
                            <button
                              type="button"
                              onClick={() => setField(p, "logo_url", "")}
                              className="cursor-pointer font-medium text-rose-600 hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={row.is_active}
                        disabled={!canEdit}
                        label={`Toggle ${row.name}`}
                        onChange={() => setField(p, "is_active", !row.is_active)}
                      />
                      <span className="text-[12.5px] font-medium text-slate-700">
                        {row.is_active ? "Active" : "Paused"}
                      </span>
                    </div>
                    {canEdit && (
                      <Button
                        size="sm"
                        variant="primary"
                        loading={savingCode === p.code}
                        onClick={() => saveProvider(p)}
                      >
                        Save
                      </Button>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-line-soft">
                  <div className="grid grid-cols-[170px_1fr_1fr_1fr] items-center gap-3 bg-sunken/20 px-5 py-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                    <span>Channel</span>
                    <span>Min (BDT)</span>
                    <span>Max (BDT)</span>
                    <span>Daily Limit (BDT)</span>
                  </div>
                  {channels.map((ch) => {
                    const enabled = row[ch.enabledKey] ?? true;
                    return (
                      <div
                        key={ch.enabledKey}
                        className="grid grid-cols-[170px_1fr_1fr_1fr] items-center gap-3 px-5 py-2.5 transition-colors hover:bg-slate-50/60"
                      >
                        <div className="flex items-center justify-between rounded-lg border border-line bg-sunken/40 px-2.5 py-1.5">
                          <span className="text-[12px] font-semibold text-slate-700">
                            {ch.label}
                          </span>
                          <Switch
                            checked={enabled}
                            disabled={!canEdit}
                            label={`Toggle ${row.name} ${ch.label}`}
                            onChange={() => setField(p, ch.enabledKey, !enabled)}
                          />
                        </div>
                        <Input
                          type="number"
                          min="0"
                          value={String(row[ch.minKey] ?? fbMin)}
                          disabled={!canEdit || !enabled}
                          onChange={(e) => setField(p, ch.minKey, Number(e.target.value))}
                          className="h-8 font-mono text-[12.5px]"
                        />
                        <Input
                          type="number"
                          min="0"
                          value={String(row[ch.maxKey] ?? fbMax)}
                          disabled={!canEdit || !enabled}
                          onChange={(e) => setField(p, ch.maxKey, Number(e.target.value))}
                          className="h-8 font-mono text-[12.5px]"
                        />
                        <Input
                          type="number"
                          min="0"
                          value={String(row[ch.dailyKey] ?? fbDaily)}
                          disabled={!canEdit || !enabled}
                          onChange={(e) => setField(p, ch.dailyKey, Number(e.target.value))}
                          className="h-8 font-mono text-[12.5px]"
                        />
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Drawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add MFS operator"
        subtitle="Add a new mobile financial service operator with a logo."
      >
        <form onSubmit={handleAddOperator} className="space-y-4">
          <Field label="Operator code" hint="lowercase, e.g. upay" required>
            <Input value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="upay" />
          </Field>
          <Field label="Display name" required>
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Upay" />
          </Field>
          <Field label="Logo URL" hint="optional">
            <Input value={newLogo} onChange={(e) => setNewLogo(e.target.value)} placeholder="https://…/logo.png" />
          </Field>
          <div>
            <p className="mb-1.5 text-[12.5px] font-medium text-slate-700">Channel availability</p>
            <div className="divide-y divide-line-soft rounded-xl border border-line bg-sunken/40">
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-[12.5px] font-medium text-slate-700">Personal</span>
                <Switch checked={newP2P} onChange={() => setNewP2P((v) => !v)} label="Enable Personal" />
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-[12.5px] font-medium text-slate-700">Merchant</span>
                <Switch checked={newP2C} onChange={() => setNewP2C((v) => !v)} label="Enable Merchant" />
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-[12.5px] font-medium text-slate-700">Agent</span>
                <Switch checked={newP2A} onChange={() => setNewP2A((v) => !v)} label="Enable Agent" />
              </div>
            </div>
          </div>
          <Button type="submit" variant="primary" loading={adding} className="w-full">
            Save operator
          </Button>
        </form>
      </Drawer>
    </>
  );
}
