"use client";

import { Fragment, useMemo, useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import {
  useClearSandboxTransactionsMutation,
  useGetDeveloperConfigQuery,
  useGetDeveloperRateLimitsQuery,
  useGetMeQuery,
  useGetPublicEnvironmentQuery,
  useGetSandboxTransactionsQuery,
  useSaveDeveloperConfigMutation,
  useTestWebhookMutation,
  useUpdateProfileMutation,
  type DeveloperConfigPayload,
} from "@/store/apiSlice";
import { pushToast } from "@/store/uiSlice";
import { Icon } from "@/components/ui/Icons";
import { Drawer } from "@/components/ui/Drawer";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Switch,
} from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

type EnvMode = "live" | "sandbox";

interface ApiKeyItem {
  id: string;
  label: string;
  keyType: "publishable" | "secret" | "authorized";
  mode: EnvMode;
  value: string;
  created: string;
}

interface WebhookItem {
  id: string;
  url: string;
  secret: string;
  events: string[];
  active: boolean;
  created: string;
}

interface DeliveryLog {
  id: string;
  webhookId?: string;
  event: string;
  url: string;
  status: number;
  delivered?: boolean;
  latencyMs: number;
  requestHeaders?: Record<string, string>;
  requestBody?: string;
  responseHeaders?: Record<string, string>;
  responseBody?: string;
  error?: string;
  at: string;
}

const AVAILABLE_EVENTS = [
  "payment.initiated",
  "payment.verifying",
  "deposit.completed",
  "deposit.failed",
  "withdrawal.requested",
  "withdrawal.completed",
  "withdrawal.failed",
  "reversal.created",
] as const;

function randomHex(len: number): string {
  const chars = "0123456789abcdef";
  let out = "";
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function maskKey(val: string): string {
  if (val.length <= 14) return val;
  return `${val.slice(0, 8)}••••••••••••${val.slice(-4)}`;
}

function defaultConfig(userId: number): DeveloperConfigPayload {
  const today = new Date().toISOString().slice(0, 10);
  const seed = String(userId).padStart(4, "0");
  return {
    mode: "live",
    keys: [
      {
        id: "pk_live",
        label: "Live Publishable Key",
        keyType: "publishable",
        mode: "live",
        value: `pk_live_${seed}${randomHex(16)}`,
        created: today,
      },
      {
        id: "sk_live",
        label: "Live Secret Key",
        keyType: "secret",
        mode: "live",
        value: `sk_live_${seed}${randomHex(24)}`,
        created: today,
      },
      {
        id: "ak_live",
        label: "Live Authorized Key",
        keyType: "authorized",
        mode: "live",
        value: `auth_live_${seed}${randomHex(24)}`,
        created: today,
      },
      {
        id: "pk_test",
        label: "Sandbox Publishable Key",
        keyType: "publishable",
        mode: "sandbox",
        value: `pk_test_${seed}${randomHex(16)}`,
        created: today,
      },
      {
        id: "sk_test",
        label: "Sandbox Secret Key",
        keyType: "secret",
        mode: "sandbox",
        value: `sk_test_${seed}${randomHex(24)}`,
        created: today,
      },
      {
        id: "ak_test",
        label: "Sandbox Authorized Key",
        keyType: "authorized",
        mode: "sandbox",
        value: `auth_test_${seed}${randomHex(24)}`,
        created: today,
      },
    ],
    webhooks: [],
    ipWhitelist: [],
    logs: [],
  };
}

export default function DevelopersPage() {
  const dispatch = useAppDispatch();
  const { user } = usePermissions();

  const [cfgOverride, setCfgOverride] = useState<DeveloperConfigPayload | null>(null);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [rollTarget, setRollTarget] = useState<ApiKeyItem | null>(null);

  const { data: devData } = useGetDeveloperConfigQuery(undefined, { skip: !user });
  const { data: rlData } = useGetDeveloperRateLimitsQuery(undefined, { skip: !user });
  const { data: envData } = useGetPublicEnvironmentQuery(undefined, { skip: !user });
  const optMode = envData?.environment?.gatewayOptionMode;
  const allowOption1 = optMode ? optMode !== "option2" : envData?.environment?.gatewayAllMethods !== false;
  const allowOption2 = optMode ? optMode !== "option1" : envData?.environment?.gatewayDirectMethod !== false;
  const allowH2H = envData?.environment?.h2hEnabled !== false;
  const {
    data: sandboxTxnsData,
    isFetching: loadingSandboxTxns,
    refetch: refetchSandboxTxns,
  } = useGetSandboxTransactionsQuery(undefined, { skip: !user });
  const [clearSandboxTxns, { isLoading: clearingSandboxTxns }] =
    useClearSandboxTransactionsMutation();
  const sandboxTxns = sandboxTxnsData?.transactions ?? [];
  const rateLimits = rlData?.rate_limits;
  const [saveDevConfig] = useSaveDeveloperConfigMutation();
  const [updateProfile, { isLoading: savingCheckoutUrls }] = useUpdateProfileMutation();
  const [triggerTestWebhook] = useTestWebhookMutation();
  const { refetch: refetchBalance } = useGetMeQuery(undefined, {
    skip: !user,
  });

  const [redirectUrlInput, setRedirectUrlInput] = useState(user?.redirect_url ?? "");
  const [successUrlInput, setSuccessUrlInput] = useState(user?.success_url ?? "");

  // Add / Edit Webhook Drawer
  const [whOpen, setWhOpen] = useState(false);
  const [editingWhId, setEditingWhId] = useState<string | null>(null);
  const [whUrl, setWhUrl] = useState("");
  const [whSecret, setWhSecret] = useState("");
  const [whEvents, setWhEvents] = useState<string[]>(["deposit.completed", "withdrawal.completed"]);
  const [whErr, setWhErr] = useState<string | null>(null);

  // IP Whitelist input
  const [ipInput, setIpInput] = useState("");
  const [testEventMap, setTestEventMap] = useState<Record<string, string>>({});
  const [testingId, setTestingId] = useState<string | null>(null);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const cfg = useMemo(
    () => cfgOverride ?? devData?.config ?? (user ? defaultConfig(user.id) : null),
    [cfgOverride, devData, user]
  );

  const persist = (next: DeveloperConfigPayload) => {
    setCfgOverride(next);
    saveDevConfig(next)
      .unwrap()
      .catch(() => {
        dispatch(pushToast({ tone: "danger", title: "Failed to sync developer config" }));
      });
  };

  if (!user || !cfg) return null;

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8080";

  const copy = (v: string, label = "Copied to clipboard") => {
    navigator.clipboard?.writeText(v).catch(() => {});
    dispatch(pushToast({ tone: "success", title: label }));
  };

  const downloadPostman = (targetMode: EnvMode = cfg.mode) => {
    const modeKeys = cfg.keys.filter((k) => k.mode === targetMode);
    const pubKey = modeKeys.find((k) => k.keyType === "publishable")?.value ?? "";
    const secKey = modeKeys.find((k) => k.keyType === "secret")?.value ?? "";
    const authKey = modeKeys.find((k) => k.keyType === "authorized")?.value ?? "";
    const livePubKey = cfg.keys.find((k) => k.mode === "live" && k.keyType === "publishable")?.value ?? "";
    const liveSecKey = cfg.keys.find((k) => k.mode === "live" && k.keyType === "secret")?.value ?? "";
    const sandboxPubKey = cfg.keys.find((k) => k.mode === "sandbox" && k.keyType === "publishable")?.value ?? "";
    const sandboxSecKey = cfg.keys.find((k) => k.mode === "sandbox" && k.keyType === "secret")?.value ?? "";
    const isSandbox = targetMode === "sandbox";
    const savePaymentVarsEvent = [
      {
        listen: "test",
        script: {
          type: "text/javascript",
          exec: [
            "if (pm.response.code >= 200 && pm.response.code < 300) {",
            "  const j = pm.response.json();",
            "  if (j?.payment?.token) pm.collectionVariables.set('payment_token', j.payment.token);",
            "  if (j?.payment?.reference) pm.collectionVariables.set('txn_reference', j.payment.reference);",
            "}",
          ],
        },
      },
    ];
    const saveWithdrawVarsEvent = [
      {
        listen: "test",
        script: {
          type: "text/javascript",
          exec: [
            "if (pm.response.code >= 200 && pm.response.code < 300) {",
            "  const j = pm.response.json();",
            "  if (j?.transaction?.reference) pm.collectionVariables.set('txn_reference', j.transaction.reference);",
            "}",
          ],
        },
      },
    ];
    const primaryWh = cfg.webhooks[0];
    const collection = {
      info: {
        name: `New Gateway Merchant API (${targetMode.toUpperCase()})`,
        description: `Postman v2.1 collection for Merchant ${user.public_id || `#${user.id}`} (${user.name}) in ${targetMode} mode. All H2H requests require BOTH X-Public-Key (pk_...) and X-API-Key (sk_...) from the same mode (${targetMode}).${isSandbox ? " Sandbox payments auto-complete with any dummy TrxID and move no real funds." : ""}`,
        schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
      },
      variable: [
        { key: "base_url", value: `${apiBase}/api` },
        { key: "merchant_public_id", value: user.public_id || String(user.id) },
        { key: "publishable_key", value: pubKey },
        { key: "secret_key", value: secKey },
        { key: "authorized_key", value: authKey },
        { key: "live_publishable_key", value: livePubKey },
        { key: "live_secret_key", value: liveSecKey },
        { key: "sandbox_publishable_key", value: sandboxPubKey },
        { key: "sandbox_secret_key", value: sandboxSecKey },
        { key: "webhook_url", value: primaryWh?.url ?? "https://api.yoursite.com/webhooks/gateway" },
        { key: "webhook_secret", value: primaryWh?.secret ?? "" },
        { key: "payment_token", value: "pay_example" },
        { key: "txn_reference", value: "DEP-261213-000001" },
      ],
      item: [
        {
          name: "Account & API Keys",
          item: [
            {
              name: "Get Merchant Balance & Profile",
              request: {
                method: "GET",
                header: [
                  { key: "X-Public-Key", value: "{{publishable_key}}" },
                  { key: "X-API-Key", value: "{{secret_key}}" },
                ],
                url: "{{base_url}}/h2h/balance",
              },
            },
            {
              name: "Get API & Browser Rate Limits",
              request: {
                method: "GET",
                header: [
                  { key: "X-Public-Key", value: "{{publishable_key}}" },
                  { key: "X-API-Key", value: "{{secret_key}}" },
                ],
                url: "{{base_url}}/h2h/rate-limits",
              },
            },
          ],
        },
        {
          name: "Payment Gateway",
          item: [
            ...(allowOption1
              ? [
                  {
                    name: "Payment Gateway: Create (All Methods)",
                    event: savePaymentVarsEvent,
                    request: {
                      method: "POST",
                      header: [
                        { key: "Content-Type", value: "application/json" },
                        { key: "X-Public-Key", value: "{{publishable_key}}" },
                        { key: "X-API-Key", value: "{{secret_key}}" },
                      ],
                      body: {
                        mode: "raw",
                        raw: JSON.stringify(
                          {
                            amount: 1100,
                            reference: isSandbox ? "GW-SANDBOX-1001" : "GW-1001",
                            note: isSandbox ? "Sandbox Gateway Order #1001" : "Gateway Order #1001",
                          },
                          null,
                          2
                        ),
                      },
                      url: "{{base_url}}/h2h/gateway/create",
                      description:
                        "Option 1 (All Methods): Returns payment_url (/pay/{token}). Opening the link shows all online methods (bKash/Nagad/Rocket) & types; clicking one assigns a number via round-robin.",
                    },
                  },
                ]
              : []),
            ...(allowOption2
              ? [
                  {
                    name: "Payment Gateway: Create (Direct Method)",
                    event: savePaymentVarsEvent,
                    request: {
                      method: "POST",
                      header: [
                        { key: "Content-Type", value: "application/json" },
                        { key: "X-Public-Key", value: "{{publishable_key}}" },
                        { key: "X-API-Key", value: "{{secret_key}}" },
                      ],
                      body: {
                        mode: "raw",
                        raw: JSON.stringify(
                          {
                            amount: 1100,
                            method: "bkash",
                            mfs_type: "agent",
                            reference: isSandbox ? "GW-SANDBOX-1002" : "GW-1002",
                            note: isSandbox ? "Sandbox Direct Gateway #1002" : "Direct Gateway #1002",
                          },
                          null,
                          2
                        ),
                      },
                      url: "{{base_url}}/h2h/gateway/create",
                      description:
                        "Option 2 (Direct Method & Type): Pre-assigns a receiving number immediately using round-robin + SIM status, and opens payment_url directly on the Pay screen.",
                    },
                  },
                ]
              : []),
            {
              name: "Payment Gateway: Track Status",
              request: {
                method: "GET",
                header: [
                  { key: "X-Public-Key", value: "{{publishable_key}}" },
                  { key: "X-API-Key", value: "{{secret_key}}" },
                ],
                url: "{{base_url}}/h2h/payments/{{payment_token}}",
                description: "Track payment gateway session status using token, reference, or trx_id.",
              },
            },
          ],
        },
        ...(allowH2H
          ? [
              {
                name: "Host-to-Host (H2H) Payments",
                item: [
                  {
                    name: "H2H: List Online Methods & Numbers",
                    request: {
                      method: "GET",
                      header: [
                        { key: "X-Public-Key", value: "{{publishable_key}}" },
                        { key: "X-API-Key", value: "{{secret_key}}" },
                      ],
                      url: "{{base_url}}/h2h/methods",
                    },
                  },
                  {
                    name: "H2H: Initiate Payment",
                    event: savePaymentVarsEvent,
                    request: {
                      method: "POST",
                      header: [
                        { key: "Content-Type", value: "application/json" },
                        { key: "X-Public-Key", value: "{{publishable_key}}" },
                        { key: "X-API-Key", value: "{{secret_key}}" },
                      ],
                      body: {
                        mode: "raw",
                        raw: JSON.stringify(
                          {
                            amount: 1100,
                            method: "bkash",
                            mfs_type: "agent",
                            from_number: "01711111111",
                            trx_id: isSandbox ? "TRXTEST123456" : "TRX987654321",
                            reference: isSandbox ? "ORDER-SANDBOX-1001" : "ORDER-1001",
                            note: isSandbox ? "Sandbox Order #1001" : "Order #1001",
                          },
                          null,
                          2
                        ),
                      },
                      url: "{{base_url}}/h2h/payments/initiate",
                    },
                  },
                  {
                    name: "H2H: Update Payment",
                    request: {
                      method: "POST",
                      header: [
                        { key: "Content-Type", value: "application/json" },
                        { key: "X-Public-Key", value: "{{publishable_key}}" },
                        { key: "X-API-Key", value: "{{secret_key}}" },
                      ],
                      body: {
                        mode: "raw",
                        raw: JSON.stringify(
                          {
                            token: "{{payment_token}}",
                            trx_id: isSandbox ? "TRXTEST123456" : "TRX987654321",
                            amount: 1100,
                            from_number: "01711111111",
                          },
                          null,
                          2
                        ),
                      },
                      url: "{{base_url}}/h2h/payments/update",
                      description:
                        "Update trx_id, amount, and/or from_number on a non-completed payment session and re-run verification.",
                    },
                  },
                  {
                    name: "H2H: Check Payment Status",
                    request: {
                      method: "GET",
                      header: [
                        { key: "X-Public-Key", value: "{{publishable_key}}" },
                        { key: "X-API-Key", value: "{{secret_key}}" },
                      ],
                      url: "{{base_url}}/h2h/payments/{{payment_token}}",
                      description: "Trace payment status using payment token, order reference, or trx_id.",
                    },
                  },
                ],
              },
            ]
          : []),
        {
          name: "Withdraw & Payouts",
          item: [
            {
              name: "Withdraw: Request Payout",
              event: saveWithdrawVarsEvent,
              request: {
                method: "POST",
                header: [
                  { key: "Content-Type", value: "application/json" },
                  { key: "X-Public-Key", value: "{{publishable_key}}" },
                  { key: "X-API-Key", value: "{{secret_key}}" },
                ],
                body: {
                  mode: "raw",
                  raw: JSON.stringify(
                    {
                      amount: 2500,
                      method: "bkash",
                      mfs_type: "personal",
                      mfs_number: "01711111111",
                      reference: isSandbox ? "PAYOUT-SANDBOX-509" : "PAYOUT-509",
                      note: isSandbox ? "Sandbox Payout #509" : "Payout #509",
                    },
                    null,
                    2
                  ),
                },
                url: "{{base_url}}/h2h/withdrawals",
                description:
                  "Request an MFS payout (Personal = Send Money, Agent = Cash In). In Sandbox mode, simulates a completed payout from your Sandbox Wallet.",
              },
            },
            {
              name: "Withdraw: Track Status",
              request: {
                method: "GET",
                header: [
                  { key: "X-Public-Key", value: "{{publishable_key}}" },
                  { key: "X-API-Key", value: "{{secret_key}}" },
                ],
                url: "{{base_url}}/h2h/transactions/{{txn_reference}}",
                description:
                  "Track withdrawal status by reference (e.g. WDL-... or WDL-SANDBOX-...).",
              },
            },
          ],
        },
        {
          name: "Transactions",
          item: [
            {
              name: "List Merchant Transactions",
              request: {
                method: "GET",
                header: [
                  { key: "X-Public-Key", value: "{{publishable_key}}" },
                  { key: "X-API-Key", value: "{{secret_key}}" },
                ],
                url: "{{base_url}}/h2h/transactions?limit=50",
              },
            },
            {
              name: "Track Transaction Status",
              request: {
                method: "GET",
                header: [
                  { key: "X-Public-Key", value: "{{publishable_key}}" },
                  { key: "X-API-Key", value: "{{secret_key}}" },
                ],
                url: "{{base_url}}/h2h/transactions/{{txn_reference}}",
              },
            },
          ],
        },
      ],
    };

    const blob = new Blob([JSON.stringify(collection, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `new-gateway-${targetMode}-postman-collection.json`;
    a.click();
    URL.revokeObjectURL(url);
    dispatch(pushToast({ tone: "success", title: `${targetMode === "live" ? "Live" : "Sandbox"} Postman collection downloaded` }));
  };

  const visibleKeys = cfg.keys.filter((k) => k.mode === cfg.mode);
  const credentialKeys = visibleKeys.filter(
    (k) => k.keyType === "publishable" || k.keyType === "secret"
  );

  const handleRollKey = () => {
    if (!rollTarget) return;
    const prefix =
      rollTarget.keyType === "publishable"
        ? rollTarget.mode === "live"
          ? "pk_live_"
          : "pk_test_"
        : rollTarget.keyType === "authorized"
          ? rollTarget.mode === "live"
            ? "auth_live_"
            : "auth_test_"
          : rollTarget.mode === "live"
            ? "sk_live_"
            : "sk_test_";
    const seed = String(user.id).padStart(4, "0");
    const newVal = `${prefix}${seed}${randomHex(rollTarget.keyType === "publishable" ? 16 : 24)}`;
    const next: DeveloperConfigPayload = {
      ...cfg,
      keys: cfg.keys.map((k) =>
        k.id === rollTarget.id
          ? { ...k, value: newVal, created: new Date().toISOString().slice(0, 10) }
          : k
      ),
    };
    persist(next);
    setRevealed((r) => ({ ...r, [rollTarget.id]: true }));
    dispatch(
      pushToast({
        tone: "success",
        title: "API key regenerated",
        body: `${rollTarget.label} has been rotated.`,
      })
    );
    setRollTarget(null);
  };

  const openAddWebhook = () => {
    setEditingWhId(null);
    setWhUrl("");
    setWhSecret("");
    setWhEvents(["deposit.completed", "withdrawal.completed"]);
    setWhErr(null);
    setWhOpen(true);
  };

  const openEditWebhook = (w: WebhookItem) => {
    setEditingWhId(w.id);
    setWhUrl(w.url);
    setWhSecret(w.secret);
    setWhEvents(w.events.length > 0 ? [...w.events] : ["deposit.completed"]);
    setWhErr(null);
    setWhOpen(true);
  };

  const handleSaveWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    setWhErr(null);
    const trimmed = whUrl.trim();
    if (!/^https?:\/\/.+/i.test(trimmed)) {
      setWhErr("Enter a valid http:// or https:// URL.");
      return;
    }
    if (/merchant-app\.com|example\.com|example\.org|yoursite\.com/i.test(trimmed)) {
      setWhErr("Please enter your real webhook endpoint URL (not a placeholder domain).");
      return;
    }
    if (whEvents.length === 0) {
      setWhErr("Select at least one webhook event.");
      return;
    }
    const customSecret = whSecret.trim();
    if (editingWhId) {
      persist({
        ...cfg,
        webhooks: cfg.webhooks.map((w) =>
          w.id === editingWhId
            ? {
                ...w,
                url: trimmed,
                secret: customSecret || w.secret,
                events: whEvents,
              }
            : w
        ),
      });
      setEditingWhId(null);
      setWhUrl("");
      setWhSecret("");
      setWhEvents(["deposit.completed", "withdrawal.completed"]);
      setWhOpen(false);
      dispatch(pushToast({ tone: "success", title: "Webhook endpoint updated" }));
      return;
    }
    const item: WebhookItem = {
      id: `wh_${randomHex(8)}`,
      url: trimmed,
      secret: customSecret || `whsec_${randomHex(24)}`,
      events: whEvents,
      active: true,
      created: new Date().toISOString().slice(0, 10),
    };
    persist({ ...cfg, webhooks: [item, ...cfg.webhooks] });
    setWhUrl("");
    setWhSecret("");
    setWhEvents(["deposit.completed", "withdrawal.completed"]);
    setWhOpen(false);
    dispatch(pushToast({ tone: "success", title: "Webhook endpoint added" }));
  };

  const toggleWebhook = (id: string) => {
    persist({
      ...cfg,
      webhooks: cfg.webhooks.map((w) =>
        w.id === id ? { ...w, active: !w.active } : w
      ),
    });
  };

  const deleteWebhook = (id: string) => {
    persist({
      ...cfg,
      webhooks: cfg.webhooks.filter((w) => w.id !== id),
    });
    dispatch(pushToast({ tone: "info", title: "Webhook endpoint removed" }));
  };

  const runWebhookTest = async (params: {
    triggerId: string;
    webhookId?: string;
    url: string;
    secret?: string;
    event: string;
  }) => {
    setTestingId(params.triggerId);
    try {
      const res = await triggerTestWebhook({
        webhook_id: params.webhookId,
        url: params.url,
        secret: params.secret,
        event: params.event,
      }).unwrap();
      setCfgOverride({ ...cfg, logs: res.logs.slice(0, 10) });
      setExpandedLogId(res.log.id);
      const ok = res.log.delivered ?? (res.log.status >= 200 && res.log.status < 300);
      dispatch(
        pushToast({
          tone: ok ? "success" : "danger",
          title: ok ? "Webhook delivered" : "Webhook delivery failed",
          body: ok
            ? `${res.log.event} → ${res.log.status} OK (${res.log.latencyMs}ms)`
            : `${res.log.event} → ${res.log.status > 0 ? `HTTP ${res.log.status}` : res.log.error || "Connection failed"}`,
        })
      );
    } catch (err: unknown) {
      const msg =
        (err as { data?: { error?: string } })?.data?.error ?? "Could not dispatch test webhook";
      dispatch(
        pushToast({
          tone: "danger",
          title: "Webhook test failed",
          body: msg,
        })
      );
    } finally {
      setTestingId(null);
    }
  };

  const testWebhook = (w: WebhookItem) => {
    const selectedEvent = testEventMap[w.id] ?? w.events[0] ?? "deposit.completed";
    void runWebhookTest({
      triggerId: w.id,
      webhookId: w.id,
      url: w.url,
      secret: w.secret,
      event: selectedEvent,
    });
  };

  const retestLog = (l: DeliveryLog) => {
    const matched = cfg.webhooks.find((w) => w.id === l.webhookId || w.url === l.url);
    void runWebhookTest({
      triggerId: l.id,
      webhookId: matched?.id ?? l.webhookId,
      url: l.url,
      secret: matched?.secret,
      event: l.event,
    });
  };

  const addIp = (e: React.FormEvent) => {
    e.preventDefault();
    const val = ipInput.trim();
    if (!val) return;
    if (cfg.ipWhitelist.includes(val)) {
      setIpInput("");
      return;
    }
    persist({ ...cfg, ipWhitelist: [...cfg.ipWhitelist, val] });
    setIpInput("");
    dispatch(pushToast({ tone: "success", title: "IP / CIDR added", body: val }));
  };

  const removeIp = (ip: string) => {
    persist({
      ...cfg,
      ipWhitelist: cfg.ipWhitelist.filter((x) => x !== ip),
    });
  };

  return (
    <>
      <PageHeader
        title="Developer options"
        icon={<Icon.Code width={20} height={20} />}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={<Icon.Download width={14} height={14} />}
              onClick={() => downloadPostman("live")}
            >
              Postman (Live)
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<Icon.Download width={14} height={14} />}
              onClick={() => downloadPostman("sandbox")}
            >
              Postman (Sandbox)
            </Button>
            <div className="flex items-center gap-1 rounded-lg border border-line bg-sunken p-1">
              {(
                [
                  { id: "live", label: "Live mode" },
                  { id: "sandbox", label: "Sandbox" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => persist({ ...cfg, mode: m.id })}
                  className={cn(
                    "cursor-pointer rounded-md px-3 py-1 text-[12px] font-semibold transition-all",
                    cfg.mode === m.id
                      ? "bg-white text-slate-900 shadow-card"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* Left column: API Keys + Webhooks */}
        <div className="space-y-5 lg:col-span-3">
          {/* API Base URL + Publishable & Secret Keys in 1 place */}
          <Card>
            <CardHeader
              title="API credentials"
              action={
                <Badge
                  className={
                    cfg.mode === "live"
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                      : "bg-amber-50 text-amber-700 ring-amber-600/15"
                  }
                  dot={cfg.mode === "live" ? "bg-emerald-500" : "bg-amber-500"}
                >
                  {cfg.mode === "live" ? "Live" : "Sandbox"}
                </Badge>
              }
            />

            <div className="border-b border-line-soft bg-sunken/40 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Gateway API Base URL
                  </p>
                  <p className="truncate font-mono text-[12.5px] font-medium text-slate-800">
                    {apiBase}/api
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Icon.Copy width={14} height={14} />}
                  onClick={() => copy(`${apiBase}/api`, "Base URL copied")}
                >
                  Copy URL
                </Button>
              </div>
            </div>

            <div className="divide-y divide-line-soft">
              {credentialKeys.map((k) => {
                const isShown = !!revealed[k.id];
                return (
                  <div
                    key={k.id}
                    className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                        <Icon.Key width={16} height={16} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[13px] font-semibold text-slate-900">{k.label}</p>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[12px] text-slate-600">
                          {isShown ? k.value : maskKey(k.value)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setRevealed((r) => ({ ...r, [k.id]: !r[k.id] }))}
                      >
                        {isShown ? "Hide" : "Reveal"}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Icon.Copy width={13} height={13} />}
                        onClick={() => copy(k.value, `${k.label} copied`)}
                      >
                        Copy
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setRollTarget(k)}>
                        Roll
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Webhooks */}
          <Card>
            <CardHeader
              title="Webhook endpoints"
              action={
                <Button
                  size="sm"
                  variant="primary"
                  icon={<Icon.Plus width={14} height={14} />}
                  onClick={openAddWebhook}
                >
                  Add endpoint
                </Button>
              }
            />

            {cfg.webhooks.length === 0 ? (
              <EmptyState
                icon={<Icon.Link width={20} height={20} />}
                title="No webhook endpoints"
                body="Add an HTTPS endpoint to receive real-time deposit and withdrawal notifications."
                action={
                  <Button size="sm" variant="primary" onClick={openAddWebhook}>
                    Add endpoint
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-line-soft">
                {cfg.webhooks.map((w) => (
                  <div key={w.id} className="space-y-2.5 px-4 py-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={cn(
                            "h-2 w-2 shrink-0 rounded-full",
                            w.active ? "bg-emerald-500" : "bg-slate-300"
                          )}
                        />
                        <p className="truncate font-mono text-[12.5px] font-semibold text-slate-900">
                          {w.url}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          className={
                            w.active
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                              : "bg-slate-100 text-slate-600 ring-slate-600/15"
                          }
                        >
                          {w.active ? "Active" : "Paused"}
                        </Badge>
                        <Switch
                          checked={w.active}
                          onChange={() => toggleWebhook(w.id)}
                          label={`Toggle ${w.url}`}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {w.events.map((ev) => (
                        <span
                          key={ev}
                          className="rounded-md bg-sunken px-2 py-0.5 font-mono text-[11px] text-slate-600"
                        >
                          {ev}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11.5px] text-slate-500">
                      <button
                        type="button"
                        onClick={() => copy(w.secret, "Signing secret copied")}
                        className="inline-flex cursor-pointer items-center gap-1 font-mono text-slate-500 hover:text-slate-900"
                      >
                        <Icon.Key width={12} height={12} />
                        Secret: {maskKey(w.secret)}
                      </button>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Select
                          value={testEventMap[w.id] ?? w.events[0] ?? "deposit.completed"}
                          onChange={(e) =>
                            setTestEventMap((prev) => ({
                              ...prev,
                              [w.id]: e.target.value,
                            }))
                          }
                          aria-label="Test event type"
                          className="h-8 w-[170px] text-[12px]"
                        >
                          {(w.events.length > 0 ? w.events : AVAILABLE_EVENTS).map((ev) => (
                            <option key={ev} value={ev}>
                              {ev}
                            </option>
                          ))}
                        </Select>
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={testingId === w.id}
                          onClick={() => testWebhook(w)}
                        >
                          Send test
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditWebhook(w)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          onClick={() => deleteWebhook(w.id)}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Recent Webhook Delivery Logs (Top last 10) */}
          <Card>
            <CardHeader
              title="Recent webhook deliveries"
              action={
                cfg.logs.length > 0 ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setExpandedLogId(null);
                      persist({ ...cfg, logs: [] });
                    }}
                  >
                    Clear
                  </Button>
                ) : undefined
              }
            />
            {cfg.logs.length === 0 ? (
              <EmptyState
                icon={<Icon.Link width={20} height={20} />}
                title="No webhook deliveries yet"
                body="Click Send test on an endpoint above to send a real signed request and inspect the response here."
              />
            ) : (
              <div className="h-scroll overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                      <th className="px-4 py-2">Status</th>
                      <th className="px-3 py-2">Event</th>
                      <th className="px-3 py-2">Endpoint &amp; Response</th>
                      <th className="px-3 py-2 text-right">Latency</th>
                      <th className="px-4 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft text-[12px]">
                    {cfg.logs.slice(0, 10).map((l) => {
                      const ok = l.delivered ?? (l.status >= 200 && l.status < 300);
                      const isExpanded = expandedLogId === l.id;
                      const previewText = l.error || l.responseBody || (ok ? "Delivered" : "No response body");
                      return (
                        <Fragment key={l.id}>
                          <tr
                            onClick={() => setExpandedLogId(isExpanded ? null : l.id)}
                            className="cursor-pointer transition-colors hover:bg-sunken/40"
                          >
                            <td className="px-4 py-2.5 whitespace-nowrap">
                              <Badge
                                className={
                                  ok
                                    ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                                    : "bg-rose-50 text-rose-700 ring-rose-600/15"
                                }
                              >
                                {l.status > 0 ? `${l.status} ${ok ? "OK" : "ERR"}` : "FAILED"}
                              </Badge>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-slate-800 whitespace-nowrap">
                              {l.event}
                            </td>
                            <td className="max-w-[180px] px-3 py-2.5">
                              <p className="truncate font-mono text-[11.5px] text-slate-700">{l.url}</p>
                              <p
                                className={cn(
                                  "truncate text-[11px]",
                                  ok ? "text-slate-500" : "text-rose-600"
                                )}
                              >
                                {previewText}
                              </p>
                            </td>
                            <td className="tnum px-3 py-2.5 text-right text-slate-500 whitespace-nowrap">
                              {l.latencyMs}ms · {l.at}
                            </td>
                            <td className="px-4 py-2.5 text-right whitespace-nowrap">
                              <div
                                className="inline-flex items-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setExpandedLogId(isExpanded ? null : l.id)}
                                >
                                  {isExpanded ? "Hide" : "Inspect"}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  loading={testingId === l.id}
                                  onClick={() => retestLog(l)}
                                >
                                  Test
                                </Button>
                              </div>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr key={`${l.id}-detail`} className="bg-sunken/40">
                              <td colSpan={5} className="px-4 py-3">
                                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                  {/* How we sent it */}
                                  <div className="space-y-2 rounded-xl border border-line bg-white p-3">
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                                        Sent Request · POST
                                      </p>
                                      {l.requestBody && (
                                        <button
                                          type="button"
                                          onClick={() => copy(l.requestBody!, "Payload copied")}
                                          className="cursor-pointer text-[11px] font-medium text-brand-600 hover:underline"
                                        >
                                          Copy JSON
                                        </button>
                                      )}
                                    </div>
                                    {l.requestHeaders && Object.keys(l.requestHeaders).length > 0 && (
                                      <div className="rounded-lg bg-sunken/60 p-2 font-mono text-[10.5px] text-slate-600">
                                        {Object.entries(l.requestHeaders).map(([hk, hv]) => (
                                          <div key={hk} className="truncate">
                                            <span className="font-semibold text-slate-800">{hk}:</span>{" "}
                                            {hv}
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                    <pre className="max-h-44 overflow-auto rounded-lg border border-line bg-slate-950 p-2.5 font-mono text-[11px] text-slate-200">
                                      {l.requestBody || "(legacy log — click Test to dispatch a live signed payload)"}
                                    </pre>
                                  </div>

                                  {/* What response came back */}
                                  <div className="space-y-2 rounded-xl border border-line bg-white p-3">
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                                        Response {l.status > 0 ? `(HTTP ${l.status})` : "(Network Error)"}
                                      </p>
                                      {(l.responseBody || l.error) && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            copy(l.error || l.responseBody || "", "Response copied")
                                          }
                                          className="cursor-pointer text-[11px] font-medium text-brand-600 hover:underline"
                                        >
                                          Copy Response
                                        </button>
                                      )}
                                    </div>
                                    {l.responseHeaders && Object.keys(l.responseHeaders).length > 0 && (
                                      <div className="rounded-lg bg-sunken/60 p-2 font-mono text-[10.5px] text-slate-600">
                                        {Object.entries(l.responseHeaders)
                                          .slice(0, 6)
                                          .map(([hk, hv]) => (
                                            <div key={hk} className="truncate">
                                              <span className="font-semibold text-slate-800">{hk}:</span>{" "}
                                              {hv}
                                            </div>
                                          ))}
                                      </div>
                                    )}
                                    <pre
                                      className={cn(
                                        "max-h-44 overflow-auto rounded-lg border border-line bg-slate-950 p-2.5 font-mono text-[11px]",
                                        ok ? "text-emerald-300" : "text-rose-300"
                                      )}
                                    >
                                      {l.error
                                        ? `Error: ${l.error}`
                                        : l.responseBody || "(empty response body)"}
                                    </pre>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

          {/* Right column: IP Whitelist + Checkout URLs */}
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader title="IP whitelist" />
            <div className="space-y-3 p-4">
              <form onSubmit={addIp} className="flex gap-2">
                <Input
                  value={ipInput}
                  onChange={(e) => setIpInput(e.target.value)}
                  placeholder="e.g. 203.0.113.10 or 10.0.0.0/24"
                  className="font-mono text-[12.5px]"
                />
                <Button type="submit" variant="primary" size="md" className="shrink-0">
                  Add IP
                </Button>
              </form>

              {cfg.ipWhitelist.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line bg-sunken/30 px-3 py-3 text-center text-[12px] text-slate-500">
                  No IP restrictions set — requests are accepted from any IP.
                </p>
              ) : (
                <ul className="divide-y divide-line-soft rounded-xl border border-line">
                  {cfg.ipWhitelist.map((ip) => (
                    <li
                      key={ip}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-[12.5px]"
                    >
                      <span className="font-mono text-slate-800">{ip}</span>
                      <button
                        type="button"
                        onClick={() => removeIp(ip)}
                        className="cursor-pointer text-[11.5px] font-medium text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          {user.role === "merchant" && (
            <Card>
              <CardHeader title="Checkout Redirect & Success URLs" />
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await updateProfile({
                      redirect_url: redirectUrlInput.trim(),
                      success_url: successUrlInput.trim(),
                    }).unwrap();
                    dispatch(
                      pushToast({
                        tone: "success",
                        title: "Checkout URLs saved",
                        body: "Default redirect and success URLs updated.",
                      })
                    );
                    refetchBalance();
                  } catch {
                    dispatch(
                      pushToast({
                        tone: "danger",
                        title: "Save failed",
                        body: "Could not save checkout URLs.",
                      })
                    );
                  }
                }}
                className="space-y-3 p-4"
              >
                <Field label="Default Redirect URL">
                  <Input
                    value={redirectUrlInput}
                    onChange={(e) => setRedirectUrlInput(e.target.value)}
                    placeholder="https://yoursite.com/payment/return"
                    className="font-mono text-[12.5px]"
                  />
                </Field>
                <Field label="Default Success URL">
                  <Input
                    value={successUrlInput}
                    onChange={(e) => setSuccessUrlInput(e.target.value)}
                    placeholder="https://yoursite.com/payment/success"
                    className="font-mono text-[12.5px]"
                  />
                </Field>
                <div className="flex items-center justify-end">
                  <Button type="submit" variant="primary" size="sm" loading={savingCheckoutUrls}>
                    Save Checkout URLs
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {rateLimits && (
            <Card>
              <CardHeader
                title="API rate limits"
                action={
                  <Badge
                    className={
                      rateLimits.enabled
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                        : "bg-slate-100 text-slate-500 ring-slate-500/15"
                    }
                  >
                    {rateLimits.enabled ? "Active" : "Disabled"}
                  </Badge>
                }
              />
              <div className="grid grid-cols-2 gap-2.5 p-4">
                <div className="rounded-xl border border-line bg-sunken/40 px-3 py-2.5">
                  <p className="text-[11px] font-medium text-slate-500">API Rate Limit (H2H)</p>
                  <p className="tnum mt-0.5 font-mono text-[15px] font-semibold text-slate-900">
                    {(rateLimits.apiEnabled ?? rateLimits.enabled)
                      ? `${rateLimits.h2hLimit || "1200"} `
                      : "Off "}
                    {(rateLimits.apiEnabled ?? rateLimits.enabled) && (
                      <span className="text-[11px] font-normal text-slate-400">
                        req / {rateLimits.apiWindowSec || rateLimits.windowSec || "60"}s
                      </span>
                    )}
                  </p>
                </div>
                <div className="rounded-xl border border-line bg-sunken/40 px-3 py-2.5">
                  <p className="text-[11px] font-medium text-slate-500">Browser Checkout</p>
                  <p className="tnum mt-0.5 font-mono text-[15px] font-semibold text-slate-900">
                    {rateLimits.enabled ? `${rateLimits.paymentLimit || "60"} ` : "Off "}
                    {rateLimits.enabled && (
                      <span className="text-[11px] font-normal text-slate-400">
                        req / {rateLimits.windowSec || "60"}s
                      </span>
                    )}
                  </p>
                </div>
                <div className="rounded-xl border border-line bg-sunken/40 px-3 py-2.5">
                  <p className="text-[11px] font-medium text-slate-500">Read / status</p>
                  <p className="tnum mt-0.5 font-mono text-[15px] font-semibold text-slate-900">
                    {rateLimits.readLimit || "180"}{" "}
                    <span className="text-[11px] font-normal text-slate-400">
                      req / {rateLimits.windowSec || "60"}s
                    </span>
                  </p>
                </div>
                <div className="rounded-xl border border-line bg-sunken/40 px-3 py-2.5">
                  <p className="text-[11px] font-medium text-slate-500">Global &amp; burst</p>
                  <p className="tnum mt-0.5 font-mono text-[15px] font-semibold text-slate-900">
                    {rateLimits.globalRpm || "120"}{" "}
                    <span className="text-[11px] font-normal text-slate-400">
                      +{rateLimits.burstLimit || "20"} burst
                    </span>
                  </p>
                </div>
              </div>
              <div className="border-t border-line-soft px-4 py-2.5 text-[11.5px] text-slate-500">
                On limit exceeded:{" "}
                <span className="font-mono font-semibold text-slate-700">
                  {rateLimits.action === "temp_ban"
                    ? `Temp ban (${rateLimits.cooldownSec || "300"}s)`
                    : rateLimits.action === "soft_delay"
                      ? "Soft delay"
                      : "HTTP 429"}
                </span>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Sandbox Transactions (isolated from main Transactions; auto-purged after 2h) */}
      <Card className="mt-5">
        <CardHeader
          title="Sandbox Transactions"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-600/15" dot="bg-emerald-500">
                Sandbox Wallet: ৳{Number(user.sandbox_balance ?? 0).toLocaleString()}
              </Badge>
              <Badge className="bg-amber-50 text-amber-700 ring-amber-600/15" dot="bg-amber-500">
                2h retention
              </Badge>
              <Button
                size="sm"
                variant="secondary"
                loading={loadingSandboxTxns}
                onClick={() => {
                  refetchSandboxTxns();
                  refetchBalance();
                }}
              >
                Refresh
              </Button>
              {sandboxTxns.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  loading={clearingSandboxTxns}
                  onClick={async () => {
                    try {
                      await clearSandboxTxns().unwrap();
                      dispatch(pushToast({ tone: "success", title: "Sandbox transactions cleared" }));
                    } catch {
                      dispatch(pushToast({ tone: "danger", title: "Failed to clear sandbox transactions" }));
                    }
                  }}
                  className="text-rose-600 hover:bg-rose-50"
                >
                  Clear
                </Button>
              )}
            </div>
          }
        />
        {sandboxTxns.length === 0 ? (
          <EmptyState
            icon={<Icon.Receipt width={20} height={20} />}
            title="No sandbox transactions"
            body="Test orders created with your Sandbox keys (pk_test_... / sk_test_...) appear here for 2 hours and never touch your main Transactions or balance."
          />
        ) : (
          <div className="h-scroll overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-4 py-2.5">Reference / Token</th>
                  <th className="px-3 py-2.5">Channel &amp; Number</th>
                  <th className="px-3 py-2.5">From / TrxID</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft text-[12.5px]">
                {sandboxTxns.map((s) => {
                  const statusTone =
                    s.status === "completed"
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                      : s.status === "failed"
                        ? "bg-rose-50 text-rose-700 ring-rose-600/15"
                        : s.status === "verifying"
                          ? "bg-sky-50 text-sky-700 ring-sky-600/15"
                          : "bg-amber-50 text-amber-700 ring-amber-600/15";
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <p className="font-mono font-semibold text-slate-900">{s.reference || "—"}</p>
                          <Badge
                            className={
                              s.kind === "withdrawal"
                                ? "bg-amber-50 text-amber-700 ring-amber-600/15"
                                : "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                            }
                          >
                            {s.kind === "withdrawal" ? "Withdraw" : "Deposit"}
                          </Badge>
                        </div>
                        <p className="font-mono text-[11px] text-slate-400">{s.token}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-medium capitalize text-slate-800">
                          {s.method} · {s.mfs_type}
                        </p>
                        <p className="font-mono text-[11.5px] text-slate-500">{s.mfs_number || "—"}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-mono text-slate-700">{s.from_number || "—"}</p>
                        <p className="font-mono text-[11px] text-slate-400">
                          {s.trx_id ? `TrxID: ${s.trx_id}` : "No TrxID yet"}
                        </p>
                      </td>
                      <td className="tnum px-3 py-2.5 text-right font-mono font-semibold text-slate-900">
                        ৳{Number(s.amount ?? 0).toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge className={statusTone}>{s.status}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right text-[11.5px] text-slate-500">
                        {new Date(s.created_at).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add / Edit Webhook Drawer */}
      <Drawer
        open={whOpen}
        onClose={() => {
          setWhOpen(false);
          setEditingWhId(null);
        }}
        title={editingWhId ? "Edit webhook endpoint" : "Add webhook endpoint"}
        subtitle="Configure a URL and secret key to receive real-time gateway event callbacks."
      >
        <form onSubmit={handleSaveWebhook} className="space-y-4">
          <Field label="Endpoint URL" required>
            <Input
              value={whUrl}
              onChange={(e) => setWhUrl(e.target.value)}
              placeholder="https://api.yoursite.com/webhooks/gateway"
              className="font-mono"
            />
          </Field>

          <Field label="Your Secret Key" hint="optional — auto-generated if left blank; sent in X-Webhook-Secret &amp; used to sign X-Webhook-Signature">
            <Input
              value={whSecret}
              onChange={(e) => setWhSecret(e.target.value)}
              placeholder="e.g. my_custom_webhook_secret_123"
              className="font-mono"
            />
          </Field>

          <div>
            <p className="mb-2 text-[12.5px] font-medium text-slate-700">
              Events to subscribe
            </p>
            <div className="space-y-2 rounded-xl border border-line p-3">
              {AVAILABLE_EVENTS.map((ev) => {
                const checked = whEvents.includes(ev);
                return (
                  <label
                    key={ev}
                    className="flex cursor-pointer items-center gap-2.5 text-[12.5px]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setWhEvents((prev) =>
                          checked ? prev.filter((x) => x !== ev) : [...prev, ev]
                        )
                      }
                      className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                    />
                    <span className="font-mono text-slate-800">{ev}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {whErr && <p className="text-[12.5px] font-medium text-rose-600">{whErr}</p>}

          <Button type="submit" variant="primary" className="w-full">
            {editingWhId ? "Save changes" : "Save webhook endpoint"}
          </Button>
        </form>
      </Drawer>

      {/* Roll Key Confirmation */}
      <ConfirmModal
        open={rollTarget !== null}
        onClose={() => setRollTarget(null)}
        title="Regenerate API key"
        description={
          rollTarget
            ? `Rotating "${rollTarget.label}" will immediately invalidate the current key. Any integration using it must be updated.`
            : ""
        }
        confirmLabel="Regenerate key"
        tone="danger"
        onConfirm={handleRollKey}
      />
    </>
  );
}
