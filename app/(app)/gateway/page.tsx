"use client";

import { useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  API_BASE_URL,
  useClearUpstreamErrorLogsMutation,
  useClearUpstreamWebhookLogsMutation,
  useConfigureAggregatorWebhookMutation,
  useCreateAggregatorMutation,
  useDeleteAggregatorMutation,
  useDeleteUpstreamErrorLogMutation,
  useGetGatewayStateQuery,
  useGetUpstreamErrorLogsQuery,
  useGetUpstreamWebhookLogsQuery,
  useSaveGatewayRoutingMutation,
  useTestAggregatorMutation,
  useUpdateAggregatorMutation,
  type AggregatorConfig,
  type GatewayRoutingConfig,
  type MFSProvider,
  type TestAggregatorResponse,
} from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import { Drawer } from "@/components/ui/Drawer";
import { Modal } from "@/components/ui/Modal";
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
  Skeleton,
  StatCard,
  Switch,
} from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

type RoutingMode = GatewayRoutingConfig["routingMode"];
type PriorityTier = AggregatorConfig["priority"];

const PRIORITY_BADGE: Record<PriorityTier, { label: string; cls: string }> = {
  primary: { label: "Primary", cls: "bg-brand-50 text-brand-700 ring-brand-600/15" },
  backup: { label: "Backup", cls: "bg-amber-50 text-amber-700 ring-amber-600/15" },
  standby: { label: "Standby", cls: "bg-slate-100 text-slate-600 ring-slate-500/15" },
};

const CHANNEL_LABEL: Record<MFSProvider, string> = {
  bkash: "bKash",
  nagad: "Nagad",
  rocket: "Rocket",
};

const CHANNEL_PILL: Record<MFSProvider, string> = {
  bkash: "bg-pink-50 text-pink-700 ring-1 ring-inset ring-pink-600/15",
  nagad: "bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-600/15",
  rocket: "bg-purple-50 text-purple-700 ring-1 ring-inset ring-purple-600/15",
};

const METHOD_COLOR: Record<string, string> = {
  GET: "text-emerald-700 bg-emerald-50",
  POST: "text-sky-700 bg-sky-50",
  PUT: "text-amber-700 bg-amber-50",
  PATCH: "text-violet-700 bg-violet-50",
  DELETE: "text-rose-700 bg-rose-50",
};

function maskSecret(val: string): string {
  if (!val) return "—";
  if (val.length <= 10) return "••••••••";
  return `${val.slice(0, 5)}••••••${val.slice(-4)}`;
}

function formatTestResponse(
  response: unknown,
  contentType?: string
): {
  text: string;
  kind: "json" | "html" | "text";
} {
  if (response === null || response === undefined) {
    return { text: String(response), kind: "text" };
  }
  if (typeof response === "string") {
    const trimmed = response.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return {
          text: JSON.stringify(JSON.parse(trimmed), null, 2),
          kind: "json",
        };
      } catch {
        // Fall through to HTML/text detection
      }
    }
    const lower = trimmed.toLowerCase();
    const ct = (contentType || "").toLowerCase();
    if (
      ct.includes("text/html") ||
      lower.startsWith("<!doctype html") ||
      lower.startsWith("<html")
    ) {
      return { text: response, kind: "html" };
    }
    return { text: response, kind: "text" };
  }
  return { text: JSON.stringify(response, null, 2), kind: "json" };
}

function buildHtmlPreviewDoc(html: string, url: string): string {
  try {
    const origin = new URL(url).origin;
    const baseTag = `<base href="${origin}/" />`;
    if (/<head[^>]*>/i.test(html)) {
      return html.replace(/<head([^>]*)>/i, `<head$1>${baseTag}`);
    }
    return `${baseTag}${html}`;
  } catch {
    return html;
  }
}

const WEBHOOK_EVENTS = [
  { id: "txn_success", label: "txn_success", desc: "Transaction success" },
  { id: "txn_failed", label: "txn_failed", desc: "Transaction failed" },
  { id: "sim_created", label: "sim_created", desc: "SIM created" },
  { id: "sim_activated", label: "sim_activated", desc: "SIM activated" },
  { id: "sim_deactivated", label: "sim_deactivated", desc: "SIM deactivated" },
  { id: "sim_deleted", label: "sim_deleted", desc: "SIM deleted" },
  { id: "status_update", label: "status_update", desc: "Status / balance update" },
] as const;

export default function GatewayPage() {
  const dispatch = useAppDispatch();
  const { user } = usePermissions();
  const isAdmin = user?.role === "admin";

  const { data, isLoading } = useGetGatewayStateQuery(undefined, { skip: !isAdmin });
  const [saveRouting] = useSaveGatewayRoutingMutation();
  const [createAggregator, { isLoading: creating }] = useCreateAggregatorMutation();
  const [updateAggregator, { isLoading: updating }] = useUpdateAggregatorMutation();
  const [deleteAggregator] = useDeleteAggregatorMutation();
  const [testAggregator, { isLoading: testingAgg }] = useTestAggregatorMutation();
  const [logPage, setLogPage] = useState(1);
  const logLimit = 20;
  const {
    data: errorLogsData,
    isFetching: loadingErrorLogs,
    refetch: refetchErrorLogs,
  } = useGetUpstreamErrorLogsQuery({ page: logPage, limit: logLimit }, { skip: !isAdmin });
  const errorLogsTotal = errorLogsData?.total ?? errorLogsData?.logs?.length ?? 0;
  const errorLogsTotalPages = Math.max(1, Math.ceil(errorLogsTotal / logLimit));
  const [deleteErrorLog] = useDeleteUpstreamErrorLogMutation();
  const [clearErrorLogs, { isLoading: clearingErrorLogs }] = useClearUpstreamErrorLogsMutation();
  const [expandedLogId, setExpandedLogId] = useState<number | null>(null);

  const {
    data: webhookLogsData,
    isFetching: loadingWebhookLogs,
    refetch: refetchWebhookLogs,
  } = useGetUpstreamWebhookLogsQuery(undefined, { skip: !isAdmin });
  const [clearWebhookLogs, { isLoading: clearingWebhookLogs }] =
    useClearUpstreamWebhookLogsMutation();
  const [configureWebhook, { isLoading: savingWebhook }] =
    useConfigureAggregatorWebhookMutation();
  const [webhookTarget, setWebhookTarget] = useState<AggregatorConfig | null>(null);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [webhookEvents, setWebhookEvents] = useState<string[]>(["txn_success"]);
  const [webhookErr, setWebhookErr] = useState<string | null>(null);
  const [expandedWebhookId, setExpandedWebhookId] = useState<number | null>(null);

  // Drawer state (Add / Edit)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [memberId, setMemberId] = useState("");
  const [simNumber, setSimNumber] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [channels, setChannels] = useState<MFSProvider[]>(["bkash", "nagad", "rocket"]);
  const [priority, setPriority] = useState<PriorityTier>("primary");
  const [active, setActive] = useState(true);
  const [formErr, setFormErr] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AggregatorConfig | null>(null);

  // Endpoint Tester state
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testAggId, setTestAggId] = useState<string>("");
  const [testMethod, setTestMethod] = useState<"GET" | "POST" | "PUT" | "PATCH" | "DELETE">("GET");
  const [testPath, setTestPath] = useState<string>("/api/health");
  const [testHeadersJson, setTestHeadersJson] = useState<string>("");
  const [testBody, setTestBody] = useState<string>("");
  const [testResult, setTestResult] = useState<TestAggregatorResponse | null>(null);
  const [testErr, setTestErr] = useState<string | null>(null);
  const [requestTab, setRequestTab] = useState<"headers" | "body" | "curl">("headers");
  const [responseView, setResponseView] = useState<"source" | "preview">("preview");
  const [copiedResponse, setCopiedResponse] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);

  if (!user) return null;

  if (!isAdmin) {
    return (
      <Card className="p-8 text-center">
        <p className="text-[14px] font-semibold text-slate-900">Admin access required</p>
        <p className="mt-1 text-[12.5px] text-slate-500">
          Only administrators can configure upstream gateway aggregators.
        </p>
      </Card>
    );
  }

  const routing: GatewayRoutingConfig = data?.routing ?? {
    autoForward: true,
    routingMode: "primary_failover",
  };
  const aggregators = data?.aggregators ?? [];
  const activeAggregators = aggregators.filter((a) => a.active);
  const primaryAgg =
    activeAggregators.find((a) => a.priority === "primary") ?? activeAggregators[0] ?? null;
  const selectedAggId = Number(testAggId) || primaryAgg?.id || aggregators[0]?.id || 0;
  const selectedAgg = aggregators.find((a) => a.id === selectedAggId) ?? null;

  const buildPreviewCurl = () => {
    const base = (selectedAgg?.base_url ?? "").replace(/\/$/, "");
    const normalizedPath = testPath.trim().startsWith("/")
      ? testPath.trim()
      : `/${testPath.trim()}`;
    const targetUrl = `${base}${normalizedPath}`;
    const shellQuote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

    const headers: Record<string, string> = {
      Accept: "application/json, text/html, */*",
    };
    const trimmedBody = testBody.trim();
    if (trimmedBody && trimmedBody !== "null") {
      headers["Content-Type"] = "application/json";
    }
    if (selectedAgg?.member_id) headers["member-id"] = selectedAgg.member_id;
    if (selectedAgg?.api_secret) headers["access-key"] = selectedAgg.api_secret;
    if (selectedAgg?.api_key) headers["public-key"] = selectedAgg.api_key;
    if (selectedAgg?.sim_number) headers["sim-number"] = selectedAgg.sim_number;

    if (testHeadersJson.trim()) {
      try {
        const obj = JSON.parse(testHeadersJson);
        if (obj && typeof obj === "object" && !Array.isArray(obj)) {
          for (const [k, v] of Object.entries(obj)) {
            if (k.trim() && String(v).trim()) {
              headers[k.trim()] = String(v).trim();
            }
          }
        }
      } catch {
        // Ignore invalid JSON while typing
      }
    }

    const lines = [`curl -X ${testMethod} ${shellQuote(targetUrl)}`];
    for (const k of Object.keys(headers).sort()) {
      lines.push(`  -H ${shellQuote(`${k}: ${headers[k]}`)}`);
    }
    if (trimmedBody && trimmedBody !== "null") {
      lines.push(`  -d ${shellQuote(trimmedBody)}`);
    }
    return lines.join(" \\\n");
  };

  const handleRunTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestErr(null);
    setTestResult(null);
    if (!selectedAggId) {
      setTestErr("Connect an aggregator first.");
      return;
    }
    if (!testPath.trim()) {
      setTestErr("Endpoint path is required.");
      return;
    }

    let parsedHeaders: Record<string, string> | undefined;
    if (testHeadersJson.trim()) {
      try {
        const obj = JSON.parse(testHeadersJson);
        if (obj && typeof obj === "object" && !Array.isArray(obj)) {
          parsedHeaders = Object.fromEntries(
            Object.entries(obj).map(([k, v]) => [k, String(v)])
          );
        } else {
          setTestErr("Custom headers must be a JSON object.");
          return;
        }
      } catch {
        setTestErr("Custom headers JSON is invalid.");
        return;
      }
    }

    let parsedPayload: unknown = undefined;
    if (testBody.trim()) {
      try {
        parsedPayload = JSON.parse(testBody);
      } catch {
        setTestErr("Request JSON body is invalid.");
        return;
      }
    }

    try {
      const res = await testAggregator({
        id: selectedAggId,
        method: testMethod,
        path: testPath.trim(),
        headers: parsedHeaders,
        payload: parsedPayload,
      }).unwrap();
      setTestResult(res);
      setResponseView(
        formatTestResponse(res.response, res.content_type).kind === "html" ? "preview" : "source"
      );
      setCopiedResponse(false);
    } catch (err: unknown) {
      const er = err as { data?: { error?: string } };
      setTestErr(er?.data?.error ?? "Test request failed.");
    }
  };

  const openAdd = () => {
    setEditingId(null);
    setName("");
    setCode("");
    setBaseUrl("");
    setMemberId("");
    setSimNumber("");
    setApiKey("");
    setApiSecret("");
    setWebhookSecret("");
    setChannels(["bkash", "nagad", "rocket"]);
    setPriority(aggregators.length === 0 ? "primary" : "backup");
    setActive(true);
    setFormErr(null);
    setDrawerOpen(true);
  };

  const openEdit = (agg: AggregatorConfig) => {
    setEditingId(agg.id);
    setName(agg.name);
    setCode(agg.code);
    setBaseUrl(agg.base_url);
    setMemberId(agg.member_id ?? "");
    setSimNumber(agg.sim_number ?? "");
    setApiKey(agg.api_key);
    setApiSecret(agg.api_secret);
    setWebhookSecret(agg.webhook_secret);
    setChannels(agg.channels);
    setPriority(agg.priority);
    setActive(agg.active);
    setFormErr(null);
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);

    if (!name.trim()) {
      setFormErr("Aggregator name is required.");
      return;
    }
    if (!code.trim()) {
      setFormErr("Provider code is required.");
      return;
    }
    if (!/^https?:\/\/.+/i.test(baseUrl.trim())) {
      setFormErr("Enter a valid Base API URL (http:// or https://).");
      return;
    }
    if (!memberId.trim()) {
      setFormErr("Member ID is required.");
      return;
    }
    if (!apiKey.trim()) {
      setFormErr("API Key / Client ID is required.");
      return;
    }
    if (channels.length === 0) {
      setFormErr("Select at least one MFS channel.");
      return;
    }

    const payload = {
      name: name.trim(),
      code: code.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_"),
      base_url: baseUrl.trim().replace(/\/$/, ""),
      member_id: memberId.trim(),
      sim_number: simNumber.trim(),
      api_key: apiKey.trim(),
      api_secret: apiSecret.trim(),
      webhook_secret: webhookSecret.trim(),
      channels,
      priority,
      active,
    };

    try {
      if (editingId) {
        await updateAggregator({ id: editingId, ...payload }).unwrap();
      } else {
        await createAggregator(payload).unwrap();
      }
      setDrawerOpen(false);
      dispatch(
        pushToast({
          tone: "success",
          title: editingId ? "Aggregator updated" : "Aggregator connected",
          body: `${payload.name} (${payload.code})`,
        })
      );
    } catch (err: unknown) {
      const e2 = err as { data?: { error?: string } };
      setFormErr(e2?.data?.error ?? "Could not save aggregator.");
    }
  };

  const toggleActive = async (agg: AggregatorConfig) => {
    try {
      await updateAggregator({ id: agg.id, active: !agg.active }).unwrap();
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Update failed" }));
    }
  };

  const makePrimary = async (agg: AggregatorConfig) => {
    try {
      await updateAggregator({ id: agg.id, priority: "primary" }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "Primary aggregator updated",
          body: `${agg.name} is now the primary route.`,
        })
      );
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Update failed" }));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteAggregator(deleteTarget.id).unwrap();
      dispatch(
        pushToast({
          tone: "info",
          title: "Aggregator removed",
          body: deleteTarget.name,
        })
      );
      setDeleteTarget(null);
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Remove failed" }));
    }
  };

  const updateRouting = async (patch: Partial<GatewayRoutingConfig>) => {
    try {
      await saveRouting({ ...routing, ...patch }).unwrap();
      dispatch(pushToast({ tone: "success", title: "Routing settings updated" }));
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Failed to save routing" }));
    }
  };

  return (
    <>
      <PageHeader
        title="Gateway & Aggregators"
        description="Connect upstream payment aggregators to route incoming merchant deposit and payout requests."
        icon={<Icon.Plug width={20} height={20} />}
        action={
          <Button
            variant="primary"
            icon={<Icon.Plus width={15} height={15} />}
            onClick={openAdd}
          >
            Connect aggregator
          </Button>
        }
      />

      {/* KPI Strip */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Connected aggregators"
          value={aggregators.length}
          icon={<Icon.Plug width={16} height={16} />}
          tone="brand"
          footnote={`${activeAggregators.length} active`}
        />
        <StatCard
          label="Primary route"
          value={primaryAgg ? primaryAgg.name : "Not set"}
          icon={<Icon.Trend width={16} height={16} />}
          tone="emerald"
          footnote={primaryAgg ? primaryAgg.code : "Connect an aggregator"}
        />
        <StatCard
          label="Request forwarding"
          value={routing.autoForward ? "Enabled" : "Paused"}
          icon={<Icon.Shield width={16} height={16} />}
          tone={routing.autoForward ? "sky" : "amber"}
          footnote="Merchant API → Aggregator"
        />
        <StatCard
          label="Routing strategy"
          value={
            routing.routingMode === "primary_failover"
              ? "Primary + Failover"
              : routing.routingMode === "channel_based"
                ? "By Channel"
                : "Round-Robin"
          }
          icon={<Icon.Hierarchy width={16} height={16} />}
          tone="violet"
          footnote="Active dispatch rule"
        />
      </div>

      {/* Aggregators Table / List */}
      <Card>
        <CardHeader
          title="Connected aggregators"
          subtitle="Upstream gateway endpoints and API credentials"
          action={
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-lg border border-line bg-sunken/50 px-2.5 py-1">
                <span className="text-[11.5px] font-medium text-slate-600">
                  Forward requests
                </span>
                <Switch
                  checked={routing.autoForward}
                  onChange={() => updateRouting({ autoForward: !routing.autoForward })}
                  label="Toggle merchant request forwarding"
                />
              </div>
              <span className="text-[12px] text-slate-500">
                {activeAggregators.length} of {aggregators.length} active
              </span>
            </div>
          }
        />

        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : aggregators.length === 0 ? (
          <EmptyState
            icon={<Icon.Plug width={20} height={20} />}
            title="No aggregators connected yet"
            body="Connect your upstream payment aggregator with its Base URL and API credentials to route merchant requests."
            action={
              <Button
                variant="primary"
                icon={<Icon.Plus width={15} height={15} />}
                onClick={openAdd}
              >
                Connect aggregator
              </Button>
            }
          />
        ) : (
          <div className="h-scroll overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-4 py-2.5">Aggregator</th>
                  <th className="px-3 py-2.5">Endpoint &amp; Key</th>
                  <th className="px-3 py-2.5">Channels</th>
                  <th className="px-3 py-2.5">Priority</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Created At</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {aggregators.map((agg) => {
                  const pr = PRIORITY_BADGE[agg.priority] ?? PRIORITY_BADGE.backup;
                  return (
                    <tr
                      key={agg.id}
                      className={cn(
                        "transition-colors hover:bg-slate-50/70",
                        !agg.active && "opacity-65"
                      )}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-sunken/70 font-mono text-[11px] font-bold uppercase text-brand-700">
                            {agg.code.slice(0, 2)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-slate-900">
                              {agg.name}
                            </p>
                            <p className="font-mono text-[11px] text-slate-400">
                              {agg.code} · {agg.updated_at?.slice(0, 10)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <p className="max-w-[230px] truncate font-mono text-[12px] text-slate-700">
                          {agg.base_url}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                          Key: {maskSecret(agg.api_key)}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          {agg.channels.map((ch) => (
                            <span
                              key={ch}
                              className={cn(
                                "rounded-md px-2 py-0.5 text-[11px] font-medium",
                                CHANNEL_PILL[ch] ?? "bg-slate-100 text-slate-700"
                              )}
                            >
                              {CHANNEL_LABEL[ch]}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <Badge className={pr.cls}>{pr.label}</Badge>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={agg.active}
                            onChange={() => toggleActive(agg)}
                            label={`Toggle ${agg.name}`}
                          />
                          <span
                            className={cn(
                              "text-[12px] font-medium",
                              agg.active ? "text-emerald-700" : "text-slate-400"
                            )}
                          >
                            {agg.active ? "Active" : "Paused"}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-[12px] text-slate-500">
                        {(agg.created_at ?? agg.updated_at)?.slice(0, 10) || "—"}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setTestAggId(String(agg.id));
                              setTestErr(null);
                              setTestResult(null);
                              setTestModalOpen(true);
                            }}
                          >
                            Test
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setWebhookTarget(agg);
                              setWebhookUrl(
                                agg.webhook_url ||
                                  `${API_BASE_URL.replace(/\/$/, "")}/api/gateway/webhook/${agg.code}`
                              );
                              setWebhookEvents(
                                agg.webhook_events?.length ? agg.webhook_events : ["txn_success"]
                              );
                              setWebhookErr(null);
                            }}
                          >
                            Webhook
                          </Button>
                          {agg.priority !== "primary" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => makePrimary(agg)}
                            >
                              Set primary
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => openEdit(agg)}
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => setDeleteTarget(agg)}
                          >
                            Remove
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Upstream Aggregator Logs */}
      <Card className="mt-6">
        <CardHeader
          title="Upstream Aggregator Logs"
          subtitle="Full request/response trace for all upstream aggregator API calls (successes and errors)."
          action={
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                loading={loadingErrorLogs}
                onClick={() => refetchErrorLogs()}
              >
                Refresh
              </Button>
              {(errorLogsData?.logs?.length ?? 0) > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  loading={clearingErrorLogs}
                  onClick={async () => {
                    await clearErrorLogs().unwrap();
                    setExpandedLogId(null);
                    setLogPage(1);
                    dispatch(pushToast({ tone: "info", title: "Upstream logs cleared" }));
                  }}
                >
                  Clear all
                </Button>
              )}
            </div>
          }
        />
        {(errorLogsData?.logs?.length ?? 0) === 0 ? (
          <div className="px-4 py-8 text-center text-[12.5px] text-slate-400">
            No upstream aggregator calls logged yet. Any request to the aggregator (status, balance, history, transfer, create_user, webhook, or test call) will appear here with full details.
          </div>
        ) : (
          <div className="divide-y divide-line-soft">
            {errorLogsData!.logs.map((log) => {
              const isOpen = expandedLogId === log.id;
              const isOk = log.http_status >= 200 && log.http_status < 300 && !log.error_message;
              return (
                <div key={log.id} className="px-4 py-3 transition-colors hover:bg-slate-50/70">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <Badge
                        className={
                          isOk
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                            : "bg-rose-50 text-rose-700 ring-rose-600/20"
                        }
                      >
                        {log.http_status > 0 ? `HTTP ${log.http_status}` : "NET ERR"}
                      </Badge>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {log.method}
                      </span>
                      <span className="rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-amber-700">
                        {log.action}
                      </span>
                      <span className="truncate font-mono text-[12px] text-slate-700">
                        {log.url}
                      </span>
                      {log.source_ip && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                          IP: {log.source_ip}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-400">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setExpandedLogId(isOpen ? null : log.id)}
                      >
                        {isOpen ? "Hide" : "Inspect"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        onClick={async () => {
                          await deleteErrorLog(log.id).unwrap();
                          if (isOpen) setExpandedLogId(null);
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                  {log.error_message && (
                    <p className="mt-1 text-[12px] font-medium text-rose-700">{log.error_message}</p>
                  )}

                  {isOpen && (
                    <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
                      <div>
                        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Request Headers
                        </p>
                        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-sky-300">
                          {log.request_headers || "(not recorded)"}
                        </pre>
                      </div>
                      <div>
                        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Request Body
                        </p>
                        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
                          {log.request_body || "(empty)"}
                        </pre>
                      </div>
                      <div>
                        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Response Body
                        </p>
                        <pre
                          className={cn(
                            "max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-950 p-3 font-mono text-[11px]",
                            isOk ? "text-emerald-300" : "text-rose-300"
                          )}
                        >
                          {log.response_body || "(empty)"}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {errorLogsTotal > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft px-4 py-3 text-[12px] text-slate-500">
            <span>
              Page {logPage} of {errorLogsTotalPages} · {errorLogsTotal} call(s) in last 30 mins
            </span>
            {errorLogsTotalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={logPage <= 1 || loadingErrorLogs}
                  onClick={() => {
                    setExpandedLogId(null);
                    setLogPage((p) => Math.max(1, p - 1));
                  }}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={logPage >= errorLogsTotalPages || loadingErrorLogs}
                  onClick={() => {
                    setExpandedLogId(null);
                    setLogPage((p) => Math.min(errorLogsTotalPages, p + 1));
                  }}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Incoming Webhook Callbacks */}
      <Card className="mt-6">
        <CardHeader
          title="Incoming Webhook Callbacks"
          subtitle="Live event callbacks received from upstream aggregators at /api/gateway/webhook/:code (verified with X-Signature HMAC-SHA256)."
          action={
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                loading={loadingWebhookLogs}
                onClick={() => refetchWebhookLogs()}
              >
                Refresh
              </Button>
              {(webhookLogsData?.logs?.length ?? 0) > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  loading={clearingWebhookLogs}
                  onClick={async () => {
                    await clearWebhookLogs().unwrap();
                    setExpandedWebhookId(null);
                    dispatch(pushToast({ tone: "info", title: "Webhook logs cleared" }));
                  }}
                >
                  Clear all
                </Button>
              )}
            </div>
          }
        />
        {(webhookLogsData?.logs?.length ?? 0) === 0 ? (
          <div className="px-4 py-8 text-center text-[12.5px] text-slate-400">
            No incoming aggregator webhooks recorded yet. Click Webhook on an aggregator to register your callback URL.
          </div>
        ) : (
          <div className="divide-y divide-line-soft">
            {webhookLogsData!.logs.map((w) => {
              const expanded = expandedWebhookId === w.id;
              return (
                <div key={w.id} className="px-4 py-3 text-[12.5px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        className={
                          w.signature_valid
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                            : "bg-amber-50 text-amber-700 ring-amber-600/20"
                        }
                      >
                        {w.signature_valid ? "HMAC Valid" : "Unverified"}
                      </Badge>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {w.event || "unknown"}
                      </span>
                      {w.aggregator_code && (
                        <span className="font-mono text-[11px] text-slate-500">
                          [{w.aggregator_code}]
                        </span>
                      )}
                      {w.trxid && (
                        <span className="font-mono text-[11.5px] text-slate-800">
                          TrxID: {w.trxid}
                        </span>
                      )}
                      {w.order_id && (
                        <span className="font-mono text-[11.5px] text-slate-600">
                          Order: {w.order_id}
                        </span>
                      )}
                      {w.msisdn && (
                        <span className="font-mono text-[11.5px] text-slate-600">
                          SIM: {w.msisdn}
                        </span>
                      )}
                      {w.amount > 0 && (
                        <span className="font-mono font-semibold text-slate-900">
                          ৳{Number(w.amount).toLocaleString()}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400">
                        {new Date(w.created_at).toLocaleString()}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setExpandedWebhookId(expanded ? null : w.id)}
                      >
                        {expanded ? "Hide" : "Payload"}
                      </Button>
                    </div>
                  </div>
                  {expanded && (
                    <pre className="mt-2 max-h-56 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11.5px] text-emerald-300">
                      {w.payload}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Configure Aggregator Webhook Modal */}
      <Modal
        open={webhookTarget !== null}
        onClose={() => setWebhookTarget(null)}
        title={webhookTarget ? `Configure Webhook · ${webhookTarget.name}` : "Configure Webhook"}
        subtitle="Syncs webhook_url and webhook_events to the upstream aggregator via POST /api/user/webhook."
        maxWidth="max-w-lg"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!webhookTarget) return;
            setWebhookErr(null);
            try {
              await configureWebhook({
                id: webhookTarget.id,
                webhook_url: webhookUrl.trim(),
                webhook_events: webhookEvents.length ? webhookEvents : ["txn_success"],
              }).unwrap();
              dispatch(
                pushToast({
                  tone: "success",
                  title: webhookUrl.trim() ? "Webhook configured on aggregator" : "Webhook disabled",
                  body: webhookTarget.name,
                })
              );
              setWebhookTarget(null);
            } catch (err: unknown) {
              const er = err as { data?: { error?: string } };
              setWebhookErr(er?.data?.error ?? "Failed to configure webhook on upstream aggregator.");
            }
          }}
          className="space-y-4"
        >
          <Field
            label="Callback Webhook URL"
            hint="Leave empty to disable webhook. Must be publicly reachable from the aggregator."
          >
            <Input
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://your-server.com/api/gateway/webhook/ap12"
              className="font-mono text-[12.5px]"
            />
          </Field>

          <div>
            <p className="mb-2 text-[12.5px] font-semibold text-slate-800">
              Subscribed Events
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {WEBHOOK_EVENTS.map((ev) => {
                const checked = webhookEvents.includes(ev.id);
                return (
                  <label
                    key={ev.id}
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-[12px] transition",
                      checked
                        ? "border-brand-500 bg-brand-50/50 text-slate-900"
                        : "border-line bg-white text-slate-600 hover:border-slate-300"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setWebhookEvents((prev) =>
                          prev.includes(ev.id)
                            ? prev.filter((x) => x !== ev.id)
                            : [...prev, ev.id]
                        )
                      }
                      className="mt-0.5 accent-brand-600"
                    />
                    <div>
                      <span className="block font-mono font-semibold">{ev.label}</span>
                      <span className="text-[11px] text-slate-400">{ev.desc}</span>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <p className="rounded-lg border border-line bg-slate-50 px-3 py-2 text-[11.5px] text-slate-500">
            Incoming callbacks are verified with{" "}
            <code className="font-mono text-slate-700">X-Signature: sha256=&lt;hex&gt;</code>{" "}
            using this aggregator&apos;s stored <code className="font-mono text-slate-700">access_key</code>.
          </p>

          {webhookErr && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-rose-700">
              {webhookErr}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={() => setWebhookTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingWebhook}>
              Save &amp; Sync to Aggregator
            </Button>
          </div>
        </form>
      </Modal>

      {/* Connect / Edit Aggregator Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingId ? "Edit aggregator" : "Connect aggregator"}
        subtitle="Configure upstream aggregator endpoint and authentication keys."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Aggregator name" required>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. PayHub BD"
              />
            </Field>
            <Field label="Provider code" required>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. payhub_bd"
                className="font-mono"
              />
            </Field>
          </div>

          <Field label="Base API URL" required>
            <Input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://api.example.com"
              className="font-mono"
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Member ID" hint="optional">
              <Input
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                placeholder="member_id"
                className="font-mono"
              />
            </Field>
            <Field label="Default SIM Number" hint="optional">
              <Input
                value={simNumber}
                onChange={(e) => setSimNumber(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="font-mono"
              />
            </Field>
          </div>

          <Field label="Public Key / API Key (public_key)" required>
            <Input
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="51ba42333c352628..."
              className="font-mono"
            />
          </Field>

          <Field label="Access Key / API Secret (access_key)" hint="also used for webhook HMAC">
            <Input
              type="password"
              value={apiSecret}
              onChange={(e) => setApiSecret(e.target.value)}
              placeholder="your access_key secret"
              className="font-mono"
            />
          </Field>

          <Field label="Webhook signing secret" hint="optional">
            <Input
              value={webhookSecret}
              onChange={(e) => setWebhookSecret(e.target.value)}
              placeholder="whsec_..."
              className="font-mono"
            />
          </Field>

          <div>
            <p className="mb-2 text-[12.5px] font-medium text-slate-700">
              Supported MFS channels
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(["bkash", "nagad", "rocket"] as const).map((ch) => {
                const checked = channels.includes(ch);
                return (
                  <label
                    key={ch}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[12.5px] font-medium transition-colors",
                      checked
                        ? "border-brand-300 bg-brand-50/70 text-brand-700"
                        : "border-line bg-white text-slate-600"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setChannels((prev) =>
                          checked ? prev.filter((x) => x !== ch) : [...prev, ch]
                        )
                      }
                      className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600"
                    />
                    {CHANNEL_LABEL[ch]}
                  </label>
                );
              })}
            </div>
          </div>

          <Field label="Priority tier">
            <Select
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityTier)}
            >
              <option value="primary">Primary</option>
              <option value="backup">Backup (Failover)</option>
              <option value="standby">Standby</option>
            </Select>
          </Field>

          <div className="flex items-center justify-between rounded-xl border border-line px-3.5 py-2.5">
            <span className="text-[12.5px] font-medium text-slate-700">
              Enable aggregator immediately
            </span>
            <Switch
              checked={active}
              onChange={() => setActive((v) => !v)}
              label="Enable aggregator"
            />
          </div>

          {formErr && (
            <p className="text-[12.5px] font-medium text-rose-600">{formErr}</p>
          )}

          <Button
            type="submit"
            variant="primary"
            loading={creating || updating}
            className="w-full"
          >
            {editingId ? "Save changes" : "Connect aggregator"}
          </Button>
        </form>
      </Drawer>

      {/* Aggregator Endpoint Tester Modal */}
      <Modal
        open={testModalOpen}
        onClose={() => setTestModalOpen(false)}
        title={
          selectedAgg
            ? `Test ${selectedAgg.name} (${selectedAgg.code})`
            : "Aggregator Endpoint Tester"
        }
        subtitle={
          selectedAgg
            ? `Send live test calls to ${selectedAgg.base_url}. Supports JSON and rendered HTML responses.`
            : "Send live test calls to a connected aggregator endpoint."
        }
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleRunTest} className="space-y-4">
          {/* Unified Request Bar */}
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="w-full lg:w-56 shrink-0">
              <Select
                value={String(selectedAggId)}
                onChange={(e) => setTestAggId(e.target.value)}
                aria-label="Target aggregator"
              >
                {aggregators.length === 0 ? (
                  <option value="">No aggregator</option>
                ) : (
                  aggregators.map((a) => (
                    <option key={a.id} value={String(a.id)}>
                      {a.name} ({a.code})
                    </option>
                  ))
                )}
              </Select>
            </div>

            <div className="flex flex-1 items-center overflow-hidden rounded-xl border border-line bg-white focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/15">
              <select
                value={testMethod}
                onChange={(e) => {
                  const m = e.target.value as "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
                  setTestMethod(m);
                  if (m !== "GET" && m !== "DELETE") setRequestTab("body");
                }}
                aria-label="HTTP method"
                className={cn(
                  "h-10 border-r border-line px-3 font-mono text-[12px] font-bold focus:outline-none",
                  METHOD_COLOR[testMethod] ?? "bg-slate-50 text-slate-700"
                )}
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="PATCH">PATCH</option>
                <option value="DELETE">DELETE</option>
              </select>

              {selectedAgg && (
                <span className="hidden select-none border-r border-line-soft bg-sunken/60 px-3 py-2.5 font-mono text-[11.5px] text-slate-400 sm:inline">
                  {selectedAgg.base_url.replace(/\/$/, "")}
                </span>
              )}

              <input
                value={testPath}
                onChange={(e) => setTestPath(e.target.value)}
                placeholder="/api/health"
                required
                className="h-10 min-w-0 flex-1 bg-transparent px-3 font-mono text-[12.5px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              loading={testingAgg}
              className="h-10 shrink-0 px-5"
            >
              Run Test Call
            </Button>
          </div>

          {/* Request Options Tabs */}
          <div className="rounded-xl border border-line bg-white p-3">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-line bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setRequestTab("headers")}
                  className={cn(
                    "rounded-md px-3 py-1 text-[11.5px] font-medium transition",
                    requestTab === "headers"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  Headers (JSON)
                </button>
                <button
                  type="button"
                  onClick={() => setRequestTab("body")}
                  className={cn(
                    "rounded-md px-3 py-1 text-[11.5px] font-medium transition",
                    requestTab === "body"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  Body (JSON)
                </button>
                <button
                  type="button"
                  onClick={() => setRequestTab("curl")}
                  className={cn(
                    "rounded-md px-3 py-1 text-[11.5px] font-medium transition",
                    requestTab === "curl"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  cURL
                </button>
              </div>
              <span className="text-[11px] text-slate-400">
                Stored aggregator keys are attached automatically
              </span>
            </div>

            {requestTab === "headers" ? (
              <Input
                value={testHeadersJson}
                onChange={(e) => setTestHeadersJson(e.target.value)}
                placeholder='{"bank": "bkash", "sim-type": "personal", "sim-number": "01XXXXXXXXX"}'
                className="bg-white font-mono text-[12px]"
              />
            ) : requestTab === "body" ? (
              <textarea
                rows={4}
                value={testBody}
                onChange={(e) => setTestBody(e.target.value)}
                className="w-full rounded-lg border border-line bg-slate-950 p-3 font-mono text-[12px] text-slate-100 focus:border-brand-500 focus:outline-none"
                placeholder="{}"
              />
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    Live cURL preview with all stored credentials & headers
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const cmd = buildPreviewCurl();
                      navigator.clipboard?.writeText(cmd);
                      setCopiedCurl(true);
                      setTimeout(() => setCopiedCurl(false), 1800);
                    }}
                  >
                    {copiedCurl ? "Copied" : "Copy cURL"}
                  </Button>
                </div>
                <pre className="max-h-56 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11.5px] leading-relaxed text-emerald-300">
                  {buildPreviewCurl()}
                </pre>
              </div>
            )}
          </div>

          {testErr && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-rose-700">
              {testErr}
            </p>
          )}

          {testResult && (() => {
            const formatted = formatTestResponse(testResult.response, testResult.content_type);
            return (
              <div className="space-y-2.5 rounded-xl border border-line bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      className={
                        testResult.ok
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                          : "bg-rose-50 text-rose-700 ring-rose-600/20"
                      }
                    >
                      HTTP {testResult.http_status}
                    </Badge>
                    <Badge className="bg-slate-200/70 text-slate-700 ring-slate-300">
                      {formatted.kind.toUpperCase()}
                    </Badge>
                    <span className="break-all font-mono text-slate-600">{testResult.url}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-500">{testResult.duration_ms} ms</span>
                    {formatted.kind === "html" && (
                      <div className="inline-flex rounded-lg border border-line bg-white p-0.5">
                        <button
                          type="button"
                          onClick={() => setResponseView("preview")}
                          className={cn(
                            "rounded-md px-2 py-0.5 text-[11px] font-medium transition",
                            responseView === "preview"
                              ? "bg-slate-900 text-white"
                              : "text-slate-600 hover:text-slate-900"
                          )}
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => setResponseView("source")}
                          className={cn(
                            "rounded-md px-2 py-0.5 text-[11px] font-medium transition",
                            responseView === "source"
                              ? "bg-slate-900 text-white"
                              : "text-slate-600 hover:text-slate-900"
                          )}
                        >
                          Source
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(formatted.text);
                        setCopiedResponse(true);
                        setTimeout(() => setCopiedResponse(false), 1800);
                      }}
                      className="rounded-md border border-line bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                    >
                      {copiedResponse ? "Copied" : "Copy"}
                    </button>
                    {formatted.kind === "html" && (
                      <a
                        href={testResult.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md border border-line bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Open ↗
                      </a>
                    )}
                  </div>
                </div>

                {formatted.kind === "html" && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
                    Upstream returned an HTML page instead of JSON. Use{" "}
                    <button
                      type="button"
                      onClick={() =>
                        setResponseView(responseView === "preview" ? "source" : "preview")
                      }
                      className="font-semibold underline"
                    >
                      {responseView === "preview" ? "Source" : "Preview"}
                    </button>{" "}
                    to switch views, or{" "}
                    <a
                      href={testResult.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold underline"
                    >
                      Open ↗
                    </a>{" "}
                    if embedded scripts are blocked by CORS.
                  </p>
                )}

                {formatted.kind === "html" && responseView === "preview" ? (
                  testResult.method === "GET" ? (
                    <iframe
                      title="HTML Response Preview"
                      src={testResult.url}
                      sandbox="allow-scripts allow-same-origin allow-forms"
                      className="h-96 w-full rounded-lg border border-line bg-white"
                    />
                  ) : (
                    <iframe
                      title="HTML Response Preview"
                      srcDoc={buildHtmlPreviewDoc(formatted.text, testResult.url)}
                      sandbox="allow-scripts"
                      className="h-96 w-full rounded-lg border border-line bg-white"
                    />
                  )
                ) : (
                  <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-950 p-3 font-mono text-[11.5px] leading-relaxed text-emerald-300">
                    {formatted.text}
                  </pre>
                )}
              </div>
            );
          })()}
        </form>
      </Modal>

      <ConfirmModal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Remove aggregator"
        description={
          deleteTarget
            ? `Disconnect "${deleteTarget.name}" from the gateway routing pool?`
            : ""
        }
        confirmLabel="Remove aggregator"
        tone="danger"
        onConfirm={confirmDelete}
      />
    </>
  );
}
