"use client";

import { useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useCreateAggregatorMutation,
  useDeleteAggregatorMutation,
  useGetGatewayStateQuery,
  useSaveGatewayRoutingMutation,
  useUpdateAggregatorMutation,
  type AggregatorConfig,
  type GatewayRoutingConfig,
  type MFSProvider,
} from "@/store/apiSlice";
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

function maskSecret(val: string): string {
  if (!val) return "—";
  if (val.length <= 10) return "••••••••";
  return `${val.slice(0, 5)}••••••${val.slice(-4)}`;
}

export default function GatewayPage() {
  const dispatch = useAppDispatch();
  const { user } = usePermissions();
  const isAdmin = user?.role === "admin";

  const { data, isLoading } = useGetGatewayStateQuery(undefined, { skip: !isAdmin });
  const [saveRouting] = useSaveGatewayRoutingMutation();
  const [createAggregator, { isLoading: creating }] = useCreateAggregatorMutation();
  const [updateAggregator, { isLoading: updating }] = useUpdateAggregatorMutation();
  const [deleteAggregator] = useDeleteAggregatorMutation();

  // Drawer state (Add / Edit)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [channels, setChannels] = useState<MFSProvider[]>(["bkash", "nagad", "rocket"]);
  const [priority, setPriority] = useState<PriorityTier>("primary");
  const [active, setActive] = useState(true);
  const [formErr, setFormErr] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AggregatorConfig | null>(null);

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

  const openAdd = () => {
    setEditingId(null);
    setName("");
    setCode("");
    setBaseUrl("");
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

      {/* Routing & Forwarding Settings */}
      <Card className="mb-5">
        <CardHeader
          title="Merchant request routing"
          subtitle="Control how incoming merchant payment requests are dispatched to connected aggregators"
        />
        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:items-center">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-sunken/40 px-4 py-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-slate-900">
                Forward merchant requests
              </p>
              <p className="text-[12px] text-slate-500">
                Route merchant API requests to the active aggregator pipeline
              </p>
            </div>
            <Switch
              checked={routing.autoForward}
              onChange={() => updateRouting({ autoForward: !routing.autoForward })}
              label="Toggle merchant request forwarding"
            />
          </div>

          <Field label="Routing strategy">
            <Select
              value={routing.routingMode}
              onChange={(e) =>
                updateRouting({ routingMode: e.target.value as RoutingMode })
              }
            >
              <option value="primary_failover">Primary + Failover (Recommended)</option>
              <option value="channel_based">Channel-based (bKash / Nagad / Rocket)</option>
              <option value="round_robin">Round-Robin load balancing</option>
            </Select>
          </Field>
        </div>
      </Card>

      {/* Aggregators Table / List */}
      <Card>
        <CardHeader
          title="Connected aggregators"
          subtitle="Upstream gateway endpoints and API credentials"
          action={
            <span className="text-[12px] text-slate-500">
              {activeAggregators.length} of {aggregators.length} active
            </span>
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
                        <p className="text-[13px] font-semibold text-slate-900">
                          {agg.name}
                        </p>
                        <p className="font-mono text-[11px] text-slate-400">
                          {agg.code} · {agg.updated_at?.slice(0, 10)}
                        </p>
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
                              className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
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
                          <span className="text-[12px] font-medium text-slate-600">
                            {agg.active ? "Active" : "Paused"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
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
              placeholder="https://api.aggregator.com/v1"
              className="font-mono"
            />
          </Field>

          <Field label="API Key / Client ID" required>
            <Input
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="pk_live_..."
              className="font-mono"
            />
          </Field>

          <Field label="API Secret" hint="optional">
            <Input
              type="password"
              value={apiSecret}
              onChange={(e) => setApiSecret(e.target.value)}
              placeholder="sk_live_..."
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
