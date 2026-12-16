"use client";

import { useMemo, useState } from "react";
import { useAppDispatch } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useBlockIPMutation,
  useGetBlockedIPsQuery,
  useGetEnvironmentQuery,
  useGetPaymentIPsQuery,
  useGetRateLimitsQuery,
  useGetSMTPSettingsQuery,
  useSaveEnvironmentMutation,
  useSaveRateLimitsMutation,
  useSaveSMTPSettingsMutation,
  useTestSMTPSettingsMutation,
  useUnblockIPMutation,
  type RateLimitConfig,
  type SMTPConfig,
} from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
  Switch,
} from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

type ThrottleAction = RateLimitConfig["action"];

const DEFAULT_SMTP: SMTPConfig = {
  enabled: false,
  host: "",
  port: 587,
  username: "",
  password: "",
  from_name: "New Gateway",
  from_email: "",
  encryption: "tls",
};

const DEFAULT_RL: RateLimitConfig = {
  enabled: true,
  globalRpm: "120",
  windowSec: "60",
  burstLimit: "20",
  authLimit: "10",
  paymentLimit: "60",
  readLimit: "180",
  apiEnabled: true,
  h2hLimit: "1200",
  apiWindowSec: "60",
  apiAction: "http_429",
  action: "http_429",
  cooldownSec: "300",
  sendHeaders: true,
};

export default function SystemSettingsPage() {
  const dispatch = useAppDispatch();

  const { data: envData } = useGetEnvironmentQuery();
  const [saveEnvironment] = useSaveEnvironmentMutation();
  const { data: rlData } = useGetRateLimitsQuery();
  const [saveRateLimitsMut, { isLoading: savingRl }] = useSaveRateLimitsMutation();
  const { data: blockedData } = useGetBlockedIPsQuery();
  const [blockIPMut, { isLoading: blockingIp }] = useBlockIPMutation();
  const [unblockIPMut] = useUnblockIPMutation();
  const { data: paymentIPsData } = useGetPaymentIPsQuery();
  const { data: smtpData } = useGetSMTPSettingsQuery();
  const [saveSmtpMut, { isLoading: savingSmtp }] = useSaveSMTPSettingsMutation();
  const [testSmtpMut, { isLoading: testingSmtp }] = useTestSMTPSettingsMutation();

  const [smtpOverride, setSmtpOverride] = useState<SMTPConfig | null>(null);
  const [showSmtpPassword, setShowSmtpPassword] = useState(false);
  const [testEmail, setTestEmail] = useState("");
  const [activeTab, setActiveTab] = useState<"general" | "trx_rules">("general");
  const [trxDelayDraft, setTrxDelayDraft] = useState<string | null>(null);
  const [savingTrxRules, setSavingTrxRules] = useState(false);
  const [syncIntervalDraft, setSyncIntervalDraft] = useState<string | null>(null);
  const [verifyDelayDraft, setVerifyDelayDraft] = useState<string | null>(null);
  const [savingSyncRules, setSavingSyncRules] = useState(false);
  const smtp = useMemo(
    () => smtpOverride ?? smtpData?.smtp ?? DEFAULT_SMTP,
    [smtpOverride, smtpData]
  );
  const updateSmtp = (patch: Partial<SMTPConfig>) => {
    setSmtpOverride((prev) => ({ ...(prev ?? smtp), ...patch }));
  };

  const saveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveSmtpMut({
        ...smtp,
        port: Number(smtp.port) || 587,
      }).unwrap();
      setSmtpOverride(null);
      dispatch(
        pushToast({
          tone: "success",
          title: "SMTP settings saved",
          body: smtp.enabled
            ? `${smtp.host}:${smtp.port} (${smtp.encryption.toUpperCase()})`
            : "SMTP delivery disabled",
        })
      );
    } catch (err: unknown) {
      const msg = (err as { data?: { error?: string } })?.data?.error ?? "Failed to save SMTP settings";
      dispatch(pushToast({ tone: "danger", title: "Save failed", body: msg }));
    }
  };

  const sendTestSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail.trim()) return;
    try {
      await testSmtpMut({ to_email: testEmail.trim() }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "Test email sent",
          body: `Delivered to ${testEmail.trim()}`,
        })
      );
    } catch (err: unknown) {
      const msg = (err as { data?: { error?: string } })?.data?.error ?? "SMTP test failed";
      dispatch(pushToast({ tone: "danger", title: "SMTP test failed", body: msg }));
    }
  };

  const [manualIP, setManualIP] = useState("");
  const [manualReason, setManualReason] = useState("");

  const maintenance = envData?.environment?.maintenance ?? false;
  const testMode = envData?.environment?.testMode ?? true;
  const h2hEnabled = envData?.environment?.h2hEnabled ?? true;
  const senderNumberPopup = envData?.environment?.senderNumberPopup ?? true;
  const requireAggregatorOnline = envData?.environment?.requireAggregatorOnline ?? true;
  const gatewayAllMethods = envData?.environment?.gatewayAllMethods ?? true;
  const gatewayDirectMethod = envData?.environment?.gatewayDirectMethod ?? true;
  const gatewayOptionMode =
    envData?.environment?.gatewayOptionMode ??
    (gatewayAllMethods && !gatewayDirectMethod
      ? "option1"
      : !gatewayAllMethods && gatewayDirectMethod
        ? "option2"
        : "all");

  const toggleEnv = async (patch: {
    maintenance?: boolean;
    testMode?: boolean;
    h2hEnabled?: boolean;
    senderNumberPopup?: boolean;
    requireAggregatorOnline?: boolean;
    gatewayOptionMode?: "all" | "option1" | "option2";
  }) => {
    const nextMode = patch.gatewayOptionMode ?? gatewayOptionMode;
    try {
      await saveEnvironment({
        maintenance: patch.maintenance ?? maintenance,
        testMode: patch.testMode ?? testMode,
        h2hEnabled: patch.h2hEnabled ?? h2hEnabled,
        senderNumberPopup: patch.senderNumberPopup ?? senderNumberPopup,
        requireAggregatorOnline: patch.requireAggregatorOnline ?? requireAggregatorOnline,
        gatewayOptionMode: nextMode,
        gatewayAllMethods: nextMode !== "option2",
        gatewayDirectMethod: nextMode !== "option1",
      }).unwrap();
      dispatch(pushToast({ tone: "success", title: "Environment updated" }));
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Failed to update environment" }));
    }
  };

  const [rlOverride, setRlOverride] = useState<RateLimitConfig | null>(null);
  const rl = useMemo(
    () => rlOverride ?? rlData?.rate_limits ?? DEFAULT_RL,
    [rlOverride, rlData]
  );

  const updateRl = (patch: Partial<RateLimitConfig>) => {
    setRlOverride((prev) => ({ ...(prev ?? rl), ...patch }));
  };

  const saveRateLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveRateLimitsMut(rl).unwrap();
      setRlOverride(null);
      dispatch(
        pushToast({
          tone: "success",
          title: "Rate limiting saved",
          body: rl.enabled
            ? `${rl.globalRpm} req / ${rl.windowSec}s · ${rl.paymentLimit} payment/min`
            : "Rate limiting disabled",
        })
      );
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Failed to save rate limits" }));
    }
  };

  const resetRateLimits = async () => {
    try {
      await saveRateLimitsMut(DEFAULT_RL).unwrap();
      setRlOverride(null);
      dispatch(pushToast({ tone: "info", title: "Rate limits reset to defaults" }));
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Reset failed" }));
    }
  };

  const blockedIPs = blockedData?.blocked_ips ?? [];
  const paymentIPs = paymentIPsData?.payment_ips ?? [];
  const blockedSet = useMemo(() => new Set(blockedIPs.map((b) => b.ip)), [blockedIPs]);

  const handleBlockIP = async (ip: string, reason?: string) => {
    const clean = ip.trim();
    if (!clean) return;
    try {
      await blockIPMut({ ip: clean, reason: reason?.trim() || undefined }).unwrap();
      setManualIP("");
      setManualReason("");
      dispatch(pushToast({ tone: "success", title: "IP blocked", body: clean }));
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Failed to block IP" }));
    }
  };

  const handleUnblockIP = async (id: number, ip: string) => {
    try {
      await unblockIPMut(id).unwrap();
      dispatch(pushToast({ tone: "success", title: "IP unblocked", body: ip }));
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Failed to unblock IP" }));
    }
  };

  return (
    <>
      <PageHeader
        title="System Settings"
        description="Environment switches, API rate limiting, IP blocking, and payment API client IPs."
        icon={<Icon.Settings width={20} height={20} />}
      />

      <div className="mb-5 flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface p-1.5 w-fit">
        {[
          { key: "general" as const, label: "General & Security" },
          { key: "trx_rules" as const, label: "TrxID & Verification" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              "cursor-pointer rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition-colors",
              activeTab === tab.key
                ? "bg-brand-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-sunken hover:text-slate-900"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "trx_rules" ? (
        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Admin TrxID Edit Rules"
              subtitle="Control whether admins can edit TrxID on rejected or delayed processing transactions."
            />
            <div className="divide-y divide-line-soft">
              <div className="flex items-center justify-between gap-4 px-5 py-4">
                <div>
                  <p className="text-[13.5px] font-semibold text-slate-900">
                    Allow Admin TrxID Edit
                  </p>
                  <p className="mt-0.5 text-[12px] text-slate-500">
                    When enabled, admins can edit the TrxID for Rejected transactions immediately, and for Processing transactions after the delay below.
                  </p>
                </div>
                <Switch
                  checked={envData?.environment?.trxEditEnabled ?? true}
                  label="Toggle Admin TrxID Edit"
                  onChange={async () => {
                    const current = envData?.environment ?? { maintenance: false, testMode: true };
                    const next = !(current.trxEditEnabled ?? true);
                    await saveEnvironment({ ...current, trxEditEnabled: next }).unwrap();
                    dispatch(
                      pushToast({
                        tone: "info",
                        title: `Admin TrxID edit ${next ? "enabled" : "disabled"}`,
                      })
                    );
                  }}
                />
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const current = envData?.environment ?? { maintenance: false, testMode: true };
                  const rawVal = trxDelayDraft ?? String(current.trxEditDelayMinutes ?? 10);
                  const mins = Math.max(0, Math.floor(Number(rawVal) || 0));
                  setSavingTrxRules(true);
                  try {
                    await saveEnvironment({
                      ...current,
                      trxEditDelayMinutes: mins,
                    }).unwrap();
                    setTrxDelayDraft(null);
                    dispatch(
                      pushToast({
                        tone: "success",
                        title: "TrxID edit delay saved",
                        body: `Processing transactions become editable after ${mins} minute(s).`,
                      })
                    );
                  } catch {
                    dispatch(pushToast({ tone: "danger", title: "Failed to save TrxID settings" }));
                  } finally {
                    setSavingTrxRules(false);
                  }
                }}
                className="flex flex-wrap items-end justify-between gap-4 px-5 py-4"
              >
                <div className="max-w-md flex-1">
                  <Field
                    label="Processing Delay (Minutes)"
                    hint="Default: 10 minutes (0 = editable immediately)"
                  >
                    <Input
                      type="number"
                      min={0}
                      max={1440}
                      value={
                        trxDelayDraft ??
                        String(envData?.environment?.trxEditDelayMinutes ?? 10)
                      }
                      onChange={(e) => setTrxDelayDraft(e.target.value)}
                      className="w-40 font-mono"
                    />
                  </Field>
                  <p className="mt-1.5 text-[12px] text-slate-500">
                    Rejected transactions are always editable when the switch above is ON. Processing transactions become editable once this many minutes have passed since creation.
                  </p>
                </div>
                <Button type="submit" variant="primary" loading={savingTrxRules}>
                  Save TrxID Rules
                </Button>
              </form>
            </div>
          </Card>

          <Card>
            <div className="border-b border-line-soft px-5 py-4">
              <div className="text-[14px] font-semibold text-slate-900">Upstream History Sync &amp; Verification</div>
              <p className="mt-0.5 text-[12px] text-slate-500">
                Control how often the background sync fetches the latest 50 SIM history entries and how long live TrxID verification waits before querying upstream once.
              </p>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const current = envData?.environment ?? { maintenance: false, testMode: true };
                const rawInterval = syncIntervalDraft ?? String(current.panelHistorySyncIntervalSeconds ?? 60);
                const rawDelay = verifyDelayDraft ?? String(current.trxVerifyDelaySeconds ?? 10);
                const syncSecs = Math.min(3600, Math.max(15, Math.floor(Number(rawInterval) || 60)));
                const verifySecs = Math.min(120, Math.max(0, Math.floor(Number(rawDelay) || 0)));
                setSavingSyncRules(true);
                try {
                  await saveEnvironment({
                    ...current,
                    panelHistorySyncIntervalSeconds: syncSecs,
                    trxVerifyDelaySeconds: verifySecs,
                  }).unwrap();
                  setSyncIntervalDraft(null);
                  setVerifyDelayDraft(null);
                  dispatch(
                    pushToast({
                      tone: "success",
                      title: "History sync settings saved",
                      body: `Panel sync every ${syncSecs}s · TrxID verify delay ${verifySecs}s.`,
                    })
                  );
                } catch {
                  dispatch(pushToast({ tone: "danger", title: "Failed to save history sync settings" }));
                } finally {
                  setSavingSyncRules(false);
                }
              }}
              className="flex flex-wrap items-end justify-between gap-4 px-5 py-4"
            >
              <div className="flex flex-wrap gap-5 flex-1">
                <Field
                  label="Panel History Sync Interval (Seconds)"
                  hint="Default: 60s (min 15s, max 3600s)"
                >
                  <Input
                    type="number"
                    min={15}
                    max={3600}
                    value={
                      syncIntervalDraft ??
                      String(envData?.environment?.panelHistorySyncIntervalSeconds ?? 60)
                    }
                    onChange={(e) => setSyncIntervalDraft(e.target.value)}
                    className="w-40 font-mono"
                  />
                </Field>
                <Field
                  label="TrxID Verification Delay (Seconds)"
                  hint="Default: 10s (0 = immediate, max 120s)"
                >
                  <Input
                    type="number"
                    min={0}
                    max={120}
                    value={
                      verifyDelayDraft ??
                      String(envData?.environment?.trxVerifyDelaySeconds ?? 10)
                    }
                    onChange={(e) => setVerifyDelayDraft(e.target.value)}
                    className="w-40 font-mono"
                  />
                </Field>
              </div>
              <Button type="submit" variant="primary" loading={savingSyncRules}>
                Save Sync Rules
              </Button>
            </form>
          </Card>
        </div>
      ) : (
      <>
      <Card>
        <CardHeader title="Environment" subtitle="Global runtime & sandbox mode switches" />
        <div className="grid grid-cols-1 divide-y divide-line-soft lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          {[
            {
              label: "Maintenance mode",
              help: "Take the checkout offline",
              on: maintenance,
              toggle: () => toggleEnv({ maintenance: !maintenance }),
            },
            {
              label: "Sandbox / test mode",
              help: "Use registered MFS numbers & auto-verify test payments",
              on: testMode,
              toggle: () => toggleEnv({ testMode: !testMode }),
            },
            {
              label: "H2H Direct Payments",
              help: "Show & allow H2H Payments in Docs, Postman, and API",
              on: h2hEnabled,
              toggle: () => toggleEnv({ h2hEnabled: !h2hEnabled }),
            },
            {
              label: "Checkout Sender Number Popup",
              help: "Ask customer for their sender number in a popup before paying",
              on: senderNumberPopup,
              toggle: () => toggleEnv({ senderNumberPopup: !senderNumberPopup }),
            },
            {
              label: "Require Both Platform & Aggregator Active",
              help: "ON: SIM shows in Gateway & API only when both Platform and Aggregator are Active. OFF: Platform Active SIMs show even if Aggregator is Offline.",
              on: requireAggregatorOnline,
              toggle: () => toggleEnv({ requireAggregatorOnline: !requireAggregatorOnline }),
            },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-4 px-5 py-4">
              <div>
                <p className="text-[13.5px] font-medium text-slate-900">{row.label}</p>
                <p className="text-[12px] text-slate-500">{row.help}</p>
              </div>
              <Switch checked={row.on} onChange={row.toggle} label={row.label} />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3 border-t border-line-soft px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[13.5px] font-medium text-slate-900">Payment Gateway Options (Docs, Postman &amp; API)</p>
            <p className="text-[12px] text-slate-500">
              Choose whether Option 1 (All Methods), Option 2 (Direct Method), or both are enabled.
            </p>
          </div>
          <div className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line bg-sunken p-1">
            {(
              [
                { id: "all", label: "All (1 & 2)" },
                { id: "option1", label: "Option 1 only" },
                { id: "option2", label: "Option 2 only" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => toggleEnv({ gatewayOptionMode: opt.id })}
                className={cn(
                  "cursor-pointer rounded-md px-3 py-1.5 text-[12px] font-semibold transition-all",
                  gatewayOptionMode === opt.id
                    ? "bg-white text-slate-900 shadow-card"
                    : "text-slate-500 hover:text-slate-800"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Rate Limiting & Throttling */}
      <Card className="mt-6">
        <CardHeader
          title="Rate Limiting &amp; Throttling"
          subtitle="Configure Browser (Console, Login &amp; Checkout) and API (H2H &amp; Webhook) rate limits separately"
          action={
            <div className="flex items-center gap-2">
              <Badge
                className={
                  rl.enabled
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                    : "bg-slate-100 text-slate-600 ring-slate-500/15"
                }
                dot={rl.enabled ? "bg-emerald-500" : "bg-slate-400"}
              >
                Browser: {rl.enabled ? "On" : "Off"}
              </Badge>
              <Badge
                className={
                  (rl.apiEnabled ?? rl.enabled)
                    ? "bg-brand-50 text-brand-700 ring-brand-600/15"
                    : "bg-slate-100 text-slate-600 ring-slate-500/15"
                }
                dot={(rl.apiEnabled ?? rl.enabled) ? "bg-brand-500" : "bg-slate-400"}
              >
                API: {(rl.apiEnabled ?? rl.enabled) ? "On" : "Off"}
              </Badge>
            </div>
          }
        />

        <form onSubmit={saveRateLimits} className="space-y-6 p-5">
          {/* 1. Browser Rate Limit */}
          <div className="space-y-4 rounded-xl border border-line bg-sunken/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-slate-900">
                  Browser Rate Limit (Console, Auth &amp; Checkout)
                </p>
                <p className="text-[12px] text-slate-500">
                  Per-IP quotas for web login, dashboard, and customer checkout pages
                </p>
              </div>
              <Switch
                checked={rl.enabled}
                onChange={() => updateRl({ enabled: !rl.enabled })}
                label="Enable browser rate limiting"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="Global requests / window">
                <Input
                  type="number"
                  min="1"
                  value={rl.globalRpm}
                  onChange={(e) => updateRl({ globalRpm: e.target.value })}
                  disabled={!rl.enabled}
                  className="font-mono"
                />
              </Field>
              <Field label="Browser window (seconds)">
                <Input
                  type="number"
                  min="1"
                  value={rl.windowSec}
                  onChange={(e) => updateRl({ windowSec: e.target.value })}
                  disabled={!rl.enabled}
                  className="font-mono"
                />
              </Field>
              <Field label="Burst allowance">
                <Input
                  type="number"
                  min="0"
                  value={rl.burstLimit}
                  onChange={(e) => updateRl({ burstLimit: e.target.value })}
                  disabled={!rl.enabled}
                  className="font-mono"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="Auth / Login limit" hint="per window">
                <Input
                  type="number"
                  min="1"
                  value={rl.authLimit}
                  onChange={(e) => updateRl({ authLimit: e.target.value })}
                  disabled={!rl.enabled}
                  className="font-mono"
                />
              </Field>
              <Field label="Checkout payment create" hint="per window">
                <Input
                  type="number"
                  min="1"
                  value={rl.paymentLimit}
                  onChange={(e) => updateRl({ paymentLimit: e.target.value })}
                  disabled={!rl.enabled}
                  className="font-mono"
                />
              </Field>
              <Field label="Balance &amp; ledger read" hint="per window">
                <Input
                  type="number"
                  min="1"
                  value={rl.readLimit}
                  onChange={(e) => updateRl({ readLimit: e.target.value })}
                  disabled={!rl.enabled}
                  className="font-mono"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Browser exceed action">
                <Select
                  value={rl.action}
                  onChange={(e) => updateRl({ action: e.target.value as ThrottleAction })}
                  disabled={!rl.enabled}
                >
                  <option value="http_429">Reject with HTTP 429 Too Many Requests</option>
                  <option value="soft_delay">Soft throttle (reject with HTTP 429)</option>
                  <option value="temp_ban">Temporary IP ban for the cooldown period</option>
                </Select>
              </Field>
              <Field label="Cooldown duration (seconds)">
                <Input
                  type="number"
                  min="10"
                  value={rl.cooldownSec}
                  onChange={(e) => updateRl({ cooldownSec: e.target.value })}
                  disabled={!rl.enabled}
                  className="font-mono"
                />
              </Field>
            </div>
          </div>

          {/* 2. API Rate Limit */}
          <div className="space-y-4 rounded-xl border border-line bg-sunken/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-slate-900">
                  API Rate Limit (Merchant H2H &amp; Webhook)
                </p>
                <p className="text-[12px] text-slate-500">
                  Per-API-key quotas for server-to-server merchant calls (never IP-banned)
                </p>
              </div>
              <Switch
                checked={rl.apiEnabled ?? rl.enabled}
                onChange={() => updateRl({ apiEnabled: !(rl.apiEnabled ?? rl.enabled) })}
                label="Enable API rate limiting"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="Merchant API (H2H) per key" hint="requests / window">
                <Input
                  type="number"
                  min="1"
                  value={rl.h2hLimit ?? "1200"}
                  onChange={(e) => updateRl({ h2hLimit: e.target.value })}
                  disabled={!(rl.apiEnabled ?? rl.enabled)}
                  className="font-mono"
                />
              </Field>
              <Field label="API window (seconds)">
                <Input
                  type="number"
                  min="1"
                  value={rl.apiWindowSec ?? rl.windowSec ?? "60"}
                  onChange={(e) => updateRl({ apiWindowSec: e.target.value })}
                  disabled={!(rl.apiEnabled ?? rl.enabled)}
                  className="font-mono"
                />
              </Field>
              <Field label="API exceed action">
                <Select
                  value={rl.apiAction ?? "http_429"}
                  onChange={(e) => updateRl({ apiAction: e.target.value as "http_429" | "soft_delay" })}
                  disabled={!(rl.apiEnabled ?? rl.enabled)}
                >
                  <option value="http_429">Reject with HTTP 429</option>
                  <option value="soft_delay">Soft throttle (HTTP 429)</option>
                </Select>
              </Field>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-sunken/40 px-4 py-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-slate-900">
                Send X-RateLimit-* headers
              </p>
              <p className="text-[12px] text-slate-500">
                Expose remaining quota &amp; reset window in API and browser responses
              </p>
            </div>
            <Switch
              checked={rl.sendHeaders}
              onChange={() => updateRl({ sendHeaders: !rl.sendHeaders })}
              label="Send X-RateLimit headers"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line-soft pt-4">
            <Button type="button" variant="ghost" onClick={resetRateLimits}>
              Reset defaults
            </Button>
            <Button type="submit" variant="primary" loading={savingRl} icon={<Icon.Check width={14} height={14} />}>
              Save rate limits
            </Button>
          </div>
        </form>
      </Card>

      {/* Blocked IPs & Payment API Client IPs */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Blocked IPs"
            subtitle="IPs automatically blocked on rate-limit errors or blocked manually"
            action={
              <Badge className="bg-rose-50 text-rose-700 ring-rose-600/15">
                {blockedIPs.length} blocked
              </Badge>
            }
          />
          <div className="space-y-4 p-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleBlockIP(manualIP, manualReason);
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <Input
                value={manualIP}
                onChange={(e) => setManualIP(e.target.value)}
                placeholder="IP address (e.g. 103.10.20.30)"
                className="h-9 min-w-[160px] flex-1 font-mono text-[12.5px]"
              />
              <Input
                value={manualReason}
                onChange={(e) => setManualReason(e.target.value)}
                placeholder="Reason (optional)"
                className="h-9 min-w-[140px] flex-1 text-[12.5px]"
              />
              <Button type="submit" size="sm" variant="primary" loading={blockingIp}>
                Block IP
              </Button>
            </form>

            {blockedIPs.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line py-6 text-center text-[12.5px] text-slate-400">
                No blocked IPs yet. Exceeding rate limits will automatically block the caller IP here.
              </p>
            ) : (
              <div className="divide-y divide-line-soft rounded-xl border border-line">
                {blockedIPs.map((b) => (
                  <div key={b.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[12.5px] font-semibold text-slate-900">
                          {b.ip}
                        </span>
                        <Badge className="bg-slate-100 text-slate-600 ring-slate-500/15">
                          {b.hits} hits
                        </Badge>
                      </div>
                      <p className="truncate text-[11.5px] text-slate-500">
                        {b.reason} · {b.endpoint}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleUnblockIP(b.id, b.ip)}
                      className="text-emerald-700 hover:bg-emerald-50"
                    >
                      Unblock
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Payment API Client IPs"
            subtitle="Captured IP addresses from Create Payment API calls"
            action={
              <Badge className="bg-slate-100 text-slate-700 ring-slate-500/15">
                {paymentIPs.length} recent
              </Badge>
            }
          />
          <div className="p-5">
            {paymentIPs.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line py-6 text-center text-[12.5px] text-slate-400">
                No payment API calls recorded yet.
              </p>
            ) : (
              <div className="max-h-[340px] divide-y divide-line-soft overflow-y-auto rounded-xl border border-line">
                {paymentIPs.map((p) => {
                  const isBlocked = blockedSet.has(p.client_ip);
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[12.5px] font-semibold text-slate-900">
                            {p.client_ip}
                          </span>
                          <span className="text-[11px] font-medium uppercase text-slate-500">
                            {p.method}
                          </span>
                          <span className="font-mono text-[11.5px] text-slate-700">
                            ৳{p.amount}
                          </span>
                        </div>
                        <p className="truncate text-[11.5px] text-slate-500">
                          {p.merchant_name || "Demo"} · {p.reference || "—"}
                        </p>
                      </div>
                      {isBlocked ? (
                        <Badge className="bg-rose-50 text-rose-700 ring-rose-600/15">
                          Blocked
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleBlockIP(p.client_ip, "Blocked from Payment API logs")}
                          className="text-rose-600 hover:bg-rose-50"
                        >
                          Block
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>

        {/* SMTP Email Configuration */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="SMTP Email Configuration"
            subtitle="Used for Forgot Password reset codes and Account Creation welcome emails"
            action={
              <div className="flex items-center gap-2.5">
                <Badge
                  className={
                    smtp.enabled
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                      : "bg-slate-100 text-slate-600 ring-slate-600/15"
                  }
                >
                  {smtp.enabled ? "Enabled" : "Disabled"}
                </Badge>
                <Switch
                  checked={smtp.enabled}
                  onChange={() => updateSmtp({ enabled: !smtp.enabled })}
                  label="Enable SMTP email delivery"
                />
              </div>
            }
          />
          <form onSubmit={saveSmtp} className="space-y-4 p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label="SMTP Host" required={smtp.enabled}>
                <Input
                  value={smtp.host}
                  onChange={(e) => updateSmtp({ host: e.target.value })}
                  placeholder="smtp.gmail.com"
                  className="font-mono"
                />
              </Field>
              <Field label="Port" required={smtp.enabled}>
                <Input
                  type="number"
                  min={1}
                  max={65535}
                  value={smtp.port}
                  onChange={(e) => updateSmtp({ port: Number(e.target.value) || 587 })}
                  placeholder="587"
                  className="font-mono"
                />
              </Field>
              <Field label="Encryption">
                <Select
                  value={smtp.encryption}
                  onChange={(e) =>
                    updateSmtp({ encryption: e.target.value as SMTPConfig["encryption"] })
                  }
                >
                  <option value="tls">TLS / STARTTLS (587)</option>
                  <option value="ssl">SSL / Implicit TLS (465)</option>
                  <option value="none">None (25)</option>
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="SMTP Username">
                <Input
                  value={smtp.username}
                  onChange={(e) => updateSmtp({ username: e.target.value })}
                  placeholder="apikey or user@domain.com"
                  className="font-mono"
                />
              </Field>
              <Field label="SMTP Password">
                <div className="relative">
                  <Input
                    type={showSmtpPassword ? "text" : "password"}
                    value={smtp.password ?? ""}
                    onChange={(e) => updateSmtp({ password: e.target.value })}
                    placeholder="App password / SMTP secret"
                    className="pr-14 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSmtpPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-500 hover:bg-sunken hover:text-slate-800"
                  >
                    {showSmtpPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </Field>
              <Field label="From Name">
                <Input
                  value={smtp.from_name}
                  onChange={(e) => updateSmtp({ from_name: e.target.value })}
                  placeholder="New Gateway"
                />
              </Field>
              <Field label="From Email" required={smtp.enabled}>
                <Input
                  type="email"
                  value={smtp.from_email}
                  onChange={(e) => updateSmtp({ from_email: e.target.value })}
                  placeholder="noreply@yourdomain.com"
                />
              </Field>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="primary" loading={savingSmtp}>
                Save SMTP settings
              </Button>
            </div>
          </form>

          <form
            onSubmit={sendTestSmtp}
            className="flex flex-wrap items-end gap-2 border-t border-line-soft bg-sunken/30 px-4 py-3"
          >
            <div className="min-w-[220px] flex-1">
              <Field label="Test SMTP delivery" hint="save settings first">
                <Input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="recipient@example.com"
                />
              </Field>
            </div>
            <Button type="submit" variant="secondary" loading={testingSmtp}>
              Send test email
            </Button>
          </form>
        </Card>

        {/* Database (PostgreSQL / Adminer) */}
        <Card>
          <CardHeader
            title="Database (PostgreSQL)"
            subtitle="Open the Adminer web console in a new tab to inspect PostgreSQL tables and run queries."
            action={
              <a
                href="/adminer"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 text-[13px] font-semibold text-white shadow-xs transition-colors hover:bg-brand-700"
              >
                Open PostgreSQL (Adminer)
              </a>
            }
          />
          <div className="grid grid-cols-1 gap-3 px-4 py-3.5 text-[12.5px] sm:grid-cols-3">
            <div className="rounded-lg border border-line-soft bg-sunken/40 px-3 py-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">System</p>
              <p className="mt-0.5 font-mono font-medium text-slate-800">PostgreSQL</p>
            </div>
            <div className="rounded-lg border border-line-soft bg-sunken/40 px-3 py-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Server</p>
              <p className="mt-0.5 font-mono font-medium text-slate-800">127.0.0.1</p>
            </div>
            <div className="rounded-lg border border-line-soft bg-sunken/40 px-3 py-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Console Path</p>
              <p className="mt-0.5 font-mono font-medium text-slate-800">/adminer</p>
            </div>
          </div>
        </Card>
      </div>
      </>
      )}
    </>
  );
}
