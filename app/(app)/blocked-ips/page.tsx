"use client";

import { useMemo, useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useBlockIPMutation,
  useGetBlockedIPsQuery,
  useGetPaymentIPsQuery,
  useGetWhitelistedIPsQuery,
  useRemoveWhitelistedIPMutation,
  useUnblockAllIPsMutation,
  useUnblockIPMutation,
  useWhitelistIPMutation,
} from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Input,
  PageHeader,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { formatDate, roleStyle } from "@/lib/cn";

type SourceFilter = "all" | "auto" | "manual";

export default function BlockedIPsPage() {
  const dispatch = useAppDispatch();
  const { user, has } = usePermissions();
  const canManage = has("roles:manage", "balance:manage");

  const { data: blockedData, isLoading: loadingBlocked, refetch: refetchBlocked } = useGetBlockedIPsQuery();
  const { data: whitelistData, isLoading: loadingWhitelist } = useGetWhitelistedIPsQuery();
  const { data: paymentIPsData, isLoading: loadingPayIPs } = useGetPaymentIPsQuery();

  const [blockIPMut, { isLoading: blocking }] = useBlockIPMutation();
  const [unblockIPMut] = useUnblockIPMutation();
  const [unblockAllMut, { isLoading: clearing }] = useUnblockAllIPsMutation();
  const [whitelistIPMut, { isLoading: whitelisting }] = useWhitelistIPMutation();
  const [removeWhitelistMut] = useRemoveWhitelistedIPMutation();

  const [manualIP, setManualIP] = useState("");
  const [manualReason, setManualReason] = useState("");
  const [durationSec, setDurationSec] = useState("0");
  const [whitelistIP, setWhitelistIP] = useState("");
  const [whitelistNote, setWhitelistNote] = useState("");
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");

  const blockedIPs = useMemo(() => blockedData?.blocked_ips ?? [], [blockedData]);
  const whitelistedIPs = useMemo(() => whitelistData?.whitelisted_ips ?? [], [whitelistData]);
  const paymentIPs = paymentIPsData?.payment_ips ?? [];
  const blockedSet = useMemo(() => new Set(blockedIPs.map((b) => b.ip)), [blockedIPs]);
  const whitelistedSet = useMemo(() => new Set(whitelistedIPs.map((w) => w.ip)), [whitelistedIPs]);

  const autoCount = useMemo(() => blockedIPs.filter((b) => b.endpoint !== "manual").length, [blockedIPs]);
  const manualCount = blockedIPs.length - autoCount;

  const filteredBlocked = useMemo(() => {
    const q = search.trim().toLowerCase();
    return blockedIPs.filter((b) => {
      if (sourceFilter === "auto" && b.endpoint === "manual") return false;
      if (sourceFilter === "manual" && b.endpoint !== "manual") return false;
      if (!q) return true;
      return (
        b.ip.toLowerCase().includes(q) ||
        (b.user_name ?? "").toLowerCase().includes(q) ||
        (b.user_email ?? "").toLowerCase().includes(q) ||
        b.reason.toLowerCase().includes(q) ||
        b.endpoint.toLowerCase().includes(q)
      );
    });
  }, [blockedIPs, search, sourceFilter]);

  if (!user) return null;

  const handleBlockIP = async (ip: string, reason?: string, durSec?: number, userName?: string) => {
    const clean = ip.trim();
    if (!clean) return;
    try {
      await blockIPMut({
        ip: clean,
        reason: reason?.trim() || undefined,
        duration_sec: durSec ?? Number(durationSec),
        user_name: userName,
      }).unwrap();
      setManualIP("");
      setManualReason("");
      dispatch(pushToast({ tone: "success", title: "IP blocked", body: clean }));
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Failed to block IP" }));
    }
  };

  const handleUnban = async (id: number, ip: string, permanent = false) => {
    try {
      await unblockIPMut({ id, permanent }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: permanent ? "IP permanently unblocked & whitelisted" : "IP unbanned",
          body: ip,
        })
      );
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Failed to unban IP" }));
    }
  };

  const handleWhitelistIP = async (ip: string, note?: string) => {
    const clean = ip.trim();
    if (!clean) return;
    try {
      await whitelistIPMut({ ip: clean, note: note?.trim() || undefined }).unwrap();
      setWhitelistIP("");
      setWhitelistNote("");
      dispatch(pushToast({ tone: "success", title: "IP whitelisted permanently", body: clean }));
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Failed to whitelist IP" }));
    }
  };

  const handleRemoveWhitelist = async (id: number, ip: string) => {
    try {
      await removeWhitelistMut(id).unwrap();
      dispatch(pushToast({ tone: "success", title: "Removed from whitelist", body: ip }));
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Failed to remove IP" }));
    }
  };

  const handleClear = async (expiredOnly: boolean) => {
    try {
      await unblockAllMut({ expired: expiredOnly }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: expiredOnly ? "Expired bans cleared" : "All IPs unbanned",
        })
      );
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Action failed" }));
    }
  };

  return (
    <>
      <PageHeader
        title="Blocked IPs"
        description="Monitor and unban IPs blocked by rate-limit violations, manual rules, or Payment API activity."
        icon={<Icon.Shield width={20} height={20} />}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="ghost" onClick={() => void refetchBlocked()}>
              Refresh
            </Button>
            {canManage && blockedIPs.length > 0 && (
              <>
                <Button size="sm" variant="ghost" loading={clearing} onClick={() => void handleClear(true)}>
                  Clear expired
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  loading={clearing}
                  onClick={() => void handleClear(false)}
                >
                  Unban all
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* Summary Strip */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <span className="text-[12px] font-medium text-slate-500">Total Blocked IPs</span>
          <p className="mt-1.5 font-mono text-[22px] font-bold text-slate-900">{blockedIPs.length}</p>
          <p className="mt-0.5 text-[11.5px] text-slate-400">Active IP bans enforced</p>
        </Card>
        <Card className="p-4">
          <span className="text-[12px] font-medium text-slate-500">Auto-Blocked (Rate Limit)</span>
          <p className="mt-1.5 font-mono text-[22px] font-bold text-rose-600">{autoCount}</p>
          <p className="mt-0.5 text-[11.5px] text-slate-400">Triggered by 429 violations</p>
        </Card>
        <Card className="p-4">
          <span className="text-[12px] font-medium text-slate-500">Manual Blocks</span>
          <p className="mt-1.5 font-mono text-[22px] font-bold text-slate-900">{manualCount}</p>
          <p className="mt-0.5 text-[11.5px] text-slate-400">Added by administrators</p>
        </Card>
        <Card className="p-4">
          <span className="text-[12px] font-medium text-slate-500">Payment API IPs</span>
          <p className="mt-1.5 font-mono text-[22px] font-bold text-slate-900">{paymentIPs.length}</p>
          <p className="mt-0.5 text-[11.5px] text-slate-400">Recent create-payment callers</p>
        </Card>
      </div>

      {/* Manual Block Form */}
      {canManage && (
        <Card className="mb-6">
          <CardHeader title="Block an IP address" subtitle="Immediately block an IP permanently or for a cooldown period" />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleBlockIP(manualIP, manualReason, Number(durationSec));
            }}
            className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-[1.2fr_1.5fr_1fr_auto]"
          >
            <Input
              value={manualIP}
              onChange={(e) => setManualIP(e.target.value)}
              placeholder="IP address (e.g. 103.10.20.30)"
              className="font-mono text-[13px]"
              required
            />
            <Input
              value={manualReason}
              onChange={(e) => setManualReason(e.target.value)}
              placeholder="Reason (optional)"
              className="text-[13px]"
            />
            <Select value={durationSec} onChange={(e) => setDurationSec(e.target.value)}>
              <option value="0">Permanent</option>
              <option value="300">5 minutes</option>
              <option value="3600">1 hour</option>
              <option value="86400">24 hours</option>
            </Select>
            <Button type="submit" variant="primary" loading={blocking}>
              Block IP
            </Button>
          </form>
        </Card>
      )}

      {/* Blocked IPs Table */}
      <Card className="mb-6">
        <CardHeader
          title="Blocked IP List"
          subtitle="All users and callers whose IP addresses are currently banned"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search IP, user, reason…"
                className="h-8 w-52 text-[12.5px]"
              />
              <Select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
                className="h-8 w-36 text-[12.5px]"
              >
                <option value="all">All sources</option>
                <option value="auto">Auto (Rate Limit)</option>
                <option value="manual">Manual</option>
              </Select>
            </div>
          }
        />

        {loadingBlocked ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : filteredBlocked.length === 0 ? (
          <p className="px-5 py-10 text-center text-[13px] text-slate-400">
            No blocked IPs match the current filter.
          </p>
        ) : (
          <div className="h-scroll overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-5 py-3">IP Address</th>
                  <th className="px-3 py-3">User / Caller</th>
                  <th className="px-3 py-3">Reason &amp; Endpoint</th>
                  <th className="px-3 py-3">Hits</th>
                  <th className="px-3 py-3">Blocked At</th>
                  <th className="px-3 py-3">Expires</th>
                  {canManage && <th className="px-5 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft text-[13px]">
                {filteredBlocked.map((b) => {
                  const rs = b.user_role ? roleStyle(b.user_role) : null;
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3 font-mono font-semibold text-slate-900">
                        {b.ip}
                      </td>
                      <td className="px-3 py-3">
                        {b.user_name ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium text-slate-900">{b.user_name}</span>
                              {rs && (
                                <Badge className={rs.badge} dot={rs.dot}>
                                  {rs.label}
                                </Badge>
                              )}
                            </div>
                            {b.user_email && (
                              <p className="text-[11.5px] text-slate-400">{b.user_email}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-[12px] text-slate-400">Unauthenticated / Guest</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-slate-700">{b.reason}</p>
                        <p className="font-mono text-[11.5px] text-slate-400">{b.endpoint}</p>
                      </td>
                      <td className="px-3 py-3">
                        <Badge className="bg-slate-100 text-slate-700 ring-slate-500/15">
                          {b.hits}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 text-[12px] text-slate-500">
                        {formatDate(b.blocked_at)}
                      </td>
                      <td className="px-3 py-3 text-[12px]">
                        {b.expires_at ? (
                          <span className="text-amber-700">{formatDate(b.expires_at)}</span>
                        ) : (
                          <Badge className="bg-rose-50 text-rose-700 ring-rose-600/15">
                            Permanent
                          </Badge>
                        )}
                      </td>
                      {canManage && (
                        <td className="px-5 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => void handleUnban(b.id, b.ip, false)}
                              className="text-emerald-700 hover:bg-emerald-50"
                            >
                              Unban
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => void handleUnban(b.id, b.ip, true)}
                              className="text-indigo-700 hover:bg-indigo-50"
                            >
                              Permanent Unblock
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Permanently Whitelisted IPs */}
      <Card className="mb-6">
        <CardHeader
          title="Permanently Unblocked / Whitelisted IPs"
          subtitle="These IPs bypass all rate limits and will never be auto-blocked"
          action={
            <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-600/15">
              {whitelistedIPs.length} whitelisted
            </Badge>
          }
        />
        {canManage && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleWhitelistIP(whitelistIP, whitelistNote);
            }}
            className="grid grid-cols-1 gap-3 border-b border-line-soft p-5 sm:grid-cols-[1.2fr_1.8fr_auto]"
          >
            <Input
              value={whitelistIP}
              onChange={(e) => setWhitelistIP(e.target.value)}
              placeholder="IP address to whitelist (e.g. 103.10.20.30)"
              className="font-mono text-[13px]"
              required
            />
            <Input
              value={whitelistNote}
              onChange={(e) => setWhitelistNote(e.target.value)}
              placeholder="Note (optional, e.g. Office / Merchant server)"
              className="text-[13px]"
            />
            <Button type="submit" variant="primary" loading={whitelisting}>
              Permanent Unblock / Whitelist
            </Button>
          </form>
        )}
        {loadingWhitelist ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-10 w-full" />
          </div>
        ) : whitelistedIPs.length === 0 ? (
          <p className="px-5 py-8 text-center text-[13px] text-slate-400">
            No permanently whitelisted IPs yet.
          </p>
        ) : (
          <div className="h-scroll overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-5 py-3">IP Address</th>
                  <th className="px-3 py-3">Note</th>
                  <th className="px-3 py-3">Added By</th>
                  <th className="px-3 py-3">Added At</th>
                  {canManage && <th className="px-5 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft text-[13px]">
                {whitelistedIPs.map((w) => (
                  <tr key={w.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3 font-mono font-semibold text-emerald-700">{w.ip}</td>
                    <td className="px-3 py-3 text-slate-700">{w.note || "—"}</td>
                    <td className="px-3 py-3 text-slate-600">{w.created_by || "Admin"}</td>
                    <td className="px-3 py-3 text-[12px] text-slate-500">{formatDate(w.created_at)}</td>
                    {canManage && (
                      <td className="px-5 py-3 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleRemoveWhitelist(w.id, w.ip)}
                          className="text-rose-600 hover:bg-rose-50"
                        >
                          Remove
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Payment API Client IPs */}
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
        {loadingPayIPs ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-12 w-full" />
          </div>
        ) : paymentIPs.length === 0 ? (
          <p className="px-5 py-8 text-center text-[13px] text-slate-400">
            No payment API calls recorded yet.
          </p>
        ) : (
          <div className="h-scroll overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-5 py-3">Client IP</th>
                  <th className="px-3 py-3">Merchant</th>
                  <th className="px-3 py-3">Method &amp; Amount</th>
                  <th className="px-3 py-3">Reference</th>
                  <th className="px-3 py-3">Time</th>
                  {canManage && <th className="px-5 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft text-[13px]">
                {paymentIPs.map((p) => {
                  const isBlocked = blockedSet.has(p.client_ip);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3 font-mono font-semibold text-slate-900">
                        {p.client_ip}
                      </td>
                      <td className="px-3 py-3 text-slate-700">{p.merchant_name || "Demo"}</td>
                      <td className="px-3 py-3">
                        <span className="mr-2 text-[11px] font-semibold uppercase text-slate-500">
                          {p.method}
                        </span>
                        <span className="font-mono font-medium text-slate-900">
                          ৳{Number(p.amount).toLocaleString()}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-mono text-[12px] text-slate-500">
                        {p.reference || "—"}
                      </td>
                      <td className="px-3 py-3 text-[12px] text-slate-500">
                        {formatDate(p.created_at)}
                      </td>
                      {canManage && (
                        <td className="px-5 py-3 text-right">
                          {isBlocked ? (
                            <Badge className="bg-rose-50 text-rose-700 ring-rose-600/15">
                              Blocked
                            </Badge>
                          ) : whitelistedSet.has(p.client_ip) ? (
                            <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-600/15">
                              Whitelisted
                            </Badge>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                void handleBlockIP(
                                  p.client_ip,
                                  "Blocked from Payment API logs",
                                  0,
                                  p.merchant_name
                                )
                              }
                              className="text-rose-600 hover:bg-rose-50"
                            >
                              Block IP
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
