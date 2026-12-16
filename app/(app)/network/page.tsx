"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import { startImpersonation, type User } from "@/store/authSlice";
import {
  useGetPartnerAgentsQuery,
  useGetTransactionsQuery,
  useGetUsersQuery,
  useImpersonateMutation,
  useUpdateUserStatusMutation,
} from "@/store/apiSlice";
const MoneyDrawer = dynamic(() => import("../directory/MoneyDrawer").then((m) => m.MoneyDrawer), { ssr: false });
const EditAccountDrawer = dynamic(() => import("../directory/EditAccountDrawer").then((m) => m.EditAccountDrawer), { ssr: false });
const CreateAccountDrawer = dynamic(() => import("../directory/CreateAccountDrawer").then((m) => m.CreateAccountDrawer), { ssr: false });
const DeleteAccountModal = dynamic(() => import("../directory/DeleteAccountModal").then((m) => m.DeleteAccountModal), { ssr: false });
const UserRatesModal = dynamic(() => import("@/components/ui/UserRatesModal").then((m) => m.UserRatesModal), { ssr: false });
import { Icon } from "@/components/ui/Icons";
import { Menu, type MenuItem } from "@/components/ui/Menu";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { Pagination, usePagination } from "@/components/ui/Pagination";
import { cn, formatDate, profilePath, roleStyle } from "@/lib/cn";

type StatusTab = "all" | "active" | "disabled";
type SortKey = "balance" | "name" | "joined";

export default function NetworkPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, has, canCreateUsers, canUpdateUsers, canDeleteUsers } = usePermissions();
  const canReadTxns = has("transactions:read");
  const canManageBalance = useAppSelector((st) => st.auth.permissions.includes("balance:manage"));
  const isAdmin = user?.role === "admin";

  const [picked, setPicked] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [sortKey, setSortKey] = useState<SortKey>("balance");
  const [impId, setImpId] = useState<number | null>(null);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [moneyTarget, setMoneyTarget] = useState<User | null>(null);
  const [moneyDir, setMoneyDir] = useState<"add" | "withdraw">("add");
  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [ratesTarget, setRatesTarget] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const { data: partnersData, isLoading } = useGetUsersQuery({ role: "partner" });
  const { data: allAgentsData } = useGetUsersQuery({ role: "agent" });
  const { data: txnData } = useGetTransactionsQuery({ limit: 500 }, { skip: !canReadTxns });
  const [impersonate] = useImpersonateMutation();
  const [updateStatus] = useUpdateUserStatusMutation();

  const partners = useMemo(() => partnersData?.users ?? [], [partnersData]);
  const allAgents = useMemo(() => allAgentsData?.users ?? [], [allAgentsData]);
  const txns = useMemo(() => txnData?.transactions ?? [], [txnData]);

  const selected =
    picked !== null && partners.some((p) => p.id === picked)
      ? picked
      : partners[0]?.id ?? null;

  const { data: agentsData, isFetching: loadingAgents } = useGetPartnerAgentsQuery(
    selected ?? 0,
    { skip: !selected }
  );

  const rawAgents = useMemo(() => agentsData?.agents ?? [], [agentsData]);

  const stats = useMemo(() => {
    const byStatus: Record<number, Record<string, number>> = {};
    const volume: Record<number, number> = {};
    for (const t of txns) {
      (byStatus[t.user_id] ??= {})[t.status] = (byStatus[t.user_id]?.[t.status] ?? 0) + 1;
      if (t.status === "completed") volume[t.user_id] = (volume[t.user_id] ?? 0) + t.amount;
    }
    return { byStatus, volume };
  }, [txns]);

  const agents = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rawAgents.filter((a) => {
      if (statusTab === "active" && !a.is_active) return false;
      if (statusTab === "disabled" && a.is_active) return false;
      if (q && !a.name.toLowerCase().includes(q) && !a.email.toLowerCase().includes(q)) return false;
      return true;
    });
    list = [...list].sort((a, b) => {
      switch (sortKey) {
        case "name":
          return a.name.localeCompare(b.name);
        case "joined":
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        default:
          return b.balance - a.balance;
      }
    });
    return list;
  }, [rawAgents, query, statusTab, sortKey]);

  const pg = usePagination(agents, 10);

  if (!user) return null;

  const current = partners.find((p) => p.id === selected) ?? null;
  const ps = roleStyle("partner");
  const as = roleStyle("agent");

  const activePartners = partners.filter((p) => p.is_active).length;
  const partnerBalance = partners.reduce((s, p) => s + p.balance, 0);
  const activeAgents = allAgents.filter((a) => a.is_active).length;
  const agentBalance = allAgents.reduce((s, a) => s + a.balance, 0);

  const loginAs = async (target: User) => {
    setImpId(target.id);
    try {
      const session = await impersonate(target.id).unwrap();
      dispatch(startImpersonation(session));
      dispatch(
        pushToast({
          tone: "info",
          title: `Signed in as ${target.name}`,
          body: `Viewing the console as this ${target.role}.`,
        })
      );
      router.push("/overview");
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Could not sign in", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setImpId(null);
    }
  };

  const toggleStatus = async (target: User) => {
    const next = !target.is_active;
    setPendingId(target.id);
    try {
      await updateStatus({ id: target.id, is_active: next }).unwrap();
      dispatch(
        pushToast({
          tone: next ? "success" : "warning",
          title: next ? "Account enabled" : "Account blocked",
          body: `${target.name} ${next ? "can sign in again." : "can no longer sign in."}`,
        })
      );
      dispatch(notify({ tone: next ? "success" : "warning", title: next ? `${target.name} enabled` : `${target.name} blocked` }));
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Update failed", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setPendingId(null);
    }
  };

  // Secondary partner actions, kept out of the header row so the money
  // buttons stay the obvious ones.
  const partnerMenu = (p: User): (MenuItem | "divider")[] => {
    const items: (MenuItem | "divider")[] = [
      { label: "Profile & MFS", icon: <Icon.Eye width={15} height={15} />, onClick: () => router.push(profilePath(p)) },
      { label: "MFS & charge rates", icon: <Icon.Chart width={15} height={15} />, onClick: () => setRatesTarget(p) },
    ];
    if (canUpdateUsers) {
      items.push({ label: "Edit profile", icon: <Icon.Edit width={15} height={15} />, onClick: () => setEditTarget(p) });
    }
    if (isAdmin && p.is_active && p.id !== user.id) {
      items.push({ label: "Login as", icon: <Icon.Logout width={15} height={15} />, onClick: () => loginAs(p), disabled: impId === p.id });
    }
    if (canUpdateUsers && p.id !== user.id) {
      items.push("divider", {
        label: p.is_active ? "Block account" : "Unblock account",
        icon: <Icon.Power width={15} height={15} />,
        tone: p.is_active ? "danger" : "default",
        onClick: () => toggleStatus(p),
        disabled: pendingId === p.id,
      });
    }
    if (canDeleteUsers && p.id !== user.id) {
      if (!canUpdateUsers) items.push("divider");
      items.push({
        label: "Delete permanently",
        icon: <Icon.X width={15} height={15} />,
        tone: "danger",
        onClick: () => setDeleteTarget(p),
      });
    }
    return items;
  };

  const rowMenu = (a: User): (MenuItem | "divider")[] => {
    const items: (MenuItem | "divider")[] = [
      { label: "View profile & MFS", icon: <Icon.Eye width={15} height={15} />, onClick: () => router.push(profilePath(a)) },
      { label: "MFS & charge rates", icon: <Icon.Chart width={15} height={15} />, onClick: () => setRatesTarget(a) },
    ];
    if (canManageBalance) {
      items.push(
        { label: "Add money", icon: <Icon.Plus width={15} height={15} />, onClick: () => { setMoneyDir("add"); setMoneyTarget(a); } },
        { label: "Withdraw", icon: <Icon.ArrowDown width={15} height={15} />, onClick: () => { setMoneyDir("withdraw"); setMoneyTarget(a); } }
      );
    }
    if (canUpdateUsers) {
      items.push({ label: "Edit profile", icon: <Icon.Edit width={15} height={15} />, onClick: () => setEditTarget(a) });
    }
    if (isAdmin && a.is_active && a.id !== user.id) {
      items.push({ label: "Login as", icon: <Icon.Logout width={15} height={15} />, onClick: () => loginAs(a), disabled: impId === a.id });
    }
    if (canUpdateUsers && a.id !== user.id) {
      items.push("divider", {
        label: a.is_active ? "Block account" : "Unblock account",
        icon: <Icon.Power width={15} height={15} />,
        tone: a.is_active ? "danger" : "default",
        onClick: () => toggleStatus(a),
        disabled: pendingId === a.id,
      });
    }
    if (canDeleteUsers && a.id !== user.id) {
      if (!canUpdateUsers) items.push("divider");
      items.push({
        label: "Delete permanently",
        icon: <Icon.X width={15} height={15} />,
        tone: "danger",
        onClick: () => setDeleteTarget(a),
      });
    }
    return items;
  };

  return (
    <>
      <PageHeader
        title="Partner network"
        description="Partners, their MFS cash-point agents, and mirrored float balances."
        icon={<Icon.Hierarchy width={20} height={20} />}
        action={
          canCreateUsers ? (
            <Button variant="primary" icon={<Icon.Plus width={16} height={16} />} onClick={() => setCreateOpen(true)}>
              {user.role === "partner" ? "Create agent" : "New account"}
            </Button>
          ) : undefined
        }
      />

      {/* Network totals: one slim strip rather than four tall tiles, so the
          partner tree below it starts above the fold. */}
      <Card className="mb-3 grid grid-cols-2 divide-line-soft sm:grid-cols-4 sm:divide-x">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="px-3.5 py-2.5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="mt-1.5 h-5 w-16" />
              </div>
            ))
          : [
              {
                label: "Partners",
                value: String(partners.length),
                hint: `${activePartners} active · ${partners.length - activePartners} off`,
                icon: <Icon.Hierarchy width={14} height={14} />,
                tone: "bg-brand-50 text-brand-600",
              },
              {
                label: "Partner float",
                value: <Money amount={partnerBalance} />,
                hint: "combined balance",
                icon: <Icon.Card width={14} height={14} />,
                tone: partnerBalance < 0 ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600",
              },
              {
                label: "Agents",
                value: String(allAgents.length),
                hint: `${activeAgents} active · ${allAgents.length - activeAgents} off`,
                icon: <Icon.Users width={14} height={14} />,
                tone: "bg-violet-50 text-violet-600",
              },
              {
                label: "Agent float",
                value: <Money amount={agentBalance} />,
                hint: "combined balance",
                icon: <Icon.Trend width={14} height={14} />,
                tone: agentBalance < 0 ? "bg-amber-50 text-amber-600" : "bg-sky-50 text-sky-600",
              },
            ].map((c) => (
              <div key={c.label} className="min-w-0 px-3.5 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded", c.tone)}>
                    {c.icon}
                  </span>
                  <p className="truncate text-[11.5px] font-medium text-slate-500">{c.label}</p>
                </div>
                <p className="tnum mt-1 truncate text-[17px] font-semibold leading-none tracking-[-0.02em] text-slate-900">
                  {c.value}
                </p>
                <p className="mt-1 truncate text-[11px] text-slate-400">{c.hint}</p>
              </div>
            ))}
      </Card>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* ------------------------------------------- Partner list */}
        <Card className="self-start lg:col-span-3">
          <CardHeader title="Partners" subtitle={`${partners.length} total`} />
          {isLoading ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-11 w-full" />
              ))}
            </div>
          ) : partners.length === 0 ? (
            <EmptyState
              icon={<Icon.Hierarchy width={20} height={20} />}
              title="No partners yet"
              body="Create a partner account to start building the network."
            />
          ) : (
            <ul className="max-h-[420px] overflow-y-auto p-1.5">
              {partners.map((p) => {
                const active = selected === p.id;
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => setPicked(p.id)}
                      aria-current={active}
                      className={cn(
                        "mb-0.5 flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-all duration-150",
                        active ? "bg-brand-50 ring-1 ring-brand-200" : "hover:bg-slate-50"
                      )}
                    >
                      <Avatar name={p.name} size="sm" color={ps.avatar} />
                      <div className="min-w-0 flex-1">
                        <p className={cn("truncate text-[13px] font-medium", active ? "text-brand-900" : "text-slate-900")}>
                          {p.name}
                        </p>
                        <p className={cn("tnum truncate text-[11px] font-medium", p.balance < 0 ? "text-amber-700" : "text-slate-500")}>
                          <Money amount={p.balance} />
                        </p>
                      </div>
                      <span
                        className={cn(
                          "tnum shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold",
                          active ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600"
                        )}
                      >
                        {p.agent_count}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* ------------------------------------------- Partner detail & Agents */}
        <div className="space-y-3 lg:col-span-9">
          {current && (
            <Card className="overflow-hidden">
              {/* Identity and the money actions share a row, but the identity
                  block keeps a 260px floor: below that the buttons drop to
                  their own line instead of squeezing the name and email into
                  a wrapped mess. Secondary actions live in the ⋯ menu. */}
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-3.5 py-3">
                <div className="flex min-w-0 flex-1 basis-[260px] items-center gap-2.5">
                  <Avatar name={current.name} size="md" color={ps.avatar} />
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                      <button
                        onClick={() => router.push(profilePath(current))}
                        className="cursor-pointer truncate text-[15px] font-semibold tracking-[-0.015em] text-slate-900 hover:text-brand-700"
                        title={current.name}
                      >
                        {current.name}
                      </button>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <Badge className={cn(ps.badge, "whitespace-nowrap")} dot={ps.dot}>
                          {ps.label}
                        </Badge>
                        <Badge
                          className={cn(
                            "whitespace-nowrap",
                            current.is_active
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                              : "bg-rose-50 text-rose-700 ring-rose-600/15"
                          )}
                          dot={current.is_active ? "bg-emerald-500" : "bg-rose-500"}
                        >
                          {current.is_active ? "Active" : "Blocked"}
                        </Badge>
                      </span>
                    </div>
                    <p
                      className="mt-0.5 truncate text-[12px] text-slate-500"
                      title={`${current.email} · joined ${formatDate(current.created_at)}`}
                    >
                      {current.email} · joined {formatDate(current.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {canManageBalance && (
                    <>
                      <Button size="sm" variant="primary" icon={<Icon.Plus width={14} height={14} />} onClick={() => { setMoneyDir("add"); setMoneyTarget(current); }}>
                        Add money
                      </Button>
                      <Button size="sm" variant="secondary" icon={<Icon.ArrowDown width={14} height={14} />} onClick={() => { setMoneyDir("withdraw"); setMoneyTarget(current); }}>
                        Withdraw
                      </Button>
                    </>
                  )}
                  <Menu items={partnerMenu(current)} label={`Actions for ${current.name}`} />
                </div>
              </div>

              {/* Float figures, on their own band so they read as a set. */}
              <dl className="grid grid-cols-2 border-t border-line-soft bg-sunken/40 sm:grid-cols-4 sm:divide-x sm:divide-line-soft">
                {[
                  {
                    label: "Balance",
                    node: <Money amount={current.balance} />,
                    tone: current.balance < 0 ? "text-amber-700" : "text-slate-900",
                  },
                  { label: "Held", node: <Money amount={current.held} />, tone: "text-slate-900" },
                  { label: "Credit limit", node: <Money amount={current.credit_limit} />, tone: "text-slate-900" },
                  {
                    label: "Agents",
                    node: (
                      <>
                        {rawAgents.length}{" "}
                        <span className="text-[11.5px] font-normal text-slate-400">
                          ({rawAgents.filter((a) => a.is_active).length} active)
                        </span>
                      </>
                    ),
                    tone: "text-slate-900",
                  },
                ].map((f) => (
                  <div key={f.label} className="min-w-0 px-3.5 py-2">
                    <dt className="truncate text-[11px] font-medium text-slate-500">{f.label}</dt>
                    <dd className={cn("tnum truncate text-[15px] font-semibold leading-tight", f.tone)}>
                      {f.node}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}

          <Card>
            <div className="flex flex-col gap-2 border-b border-line-soft p-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-sunken p-0.5">
                {(["all", "active", "disabled"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setStatusTab(t)}
                    className={cn(
                      "cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium capitalize transition-all duration-150",
                      statusTab === t ? "bg-white text-slate-900 shadow-card" : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-1 sm:flex-wrap sm:items-center lg:justify-end">
                <Select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)} className="w-full sm:w-[140px]">
                  <option value="balance">Sort: Balance</option>
                  <option value="name">Sort: Name</option>
                  <option value="joined">Sort: Newest</option>
                </Select>
                <div className="relative w-full sm:flex-1 lg:w-[200px] lg:flex-none">
                  <Icon.Search width={15} height={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search agents…"
                    aria-label="Search agents"
                    className="h-8 w-full rounded-lg border border-line bg-white pl-8 pr-2.5 text-[12.5px] text-slate-900 placeholder:text-slate-400 transition-all duration-150 hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {!selected ? (
              <EmptyState
                icon={<Icon.Hierarchy width={20} height={20} />}
                title="No partner selected"
                body="Pick a partner on the left to see who reports to them."
              />
            ) : loadingAgents ? (
              <div className="space-y-2 p-3.5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-9 w-full" />
                ))}
              </div>
            ) : agents.length === 0 ? (
              <EmptyState
                icon={<Icon.Users width={20} height={20} />}
                title={rawAgents.length === 0 ? "No agents yet" : "No matching agents"}
                body={
                  rawAgents.length === 0
                    ? `${current?.name ?? "This partner"} has not onboarded any agents.`
                    : "Adjust your search or status filter."
                }
              />
            ) : (
              <div className="h-scroll overflow-x-auto">
                {/* Held rides along under Balance and Joined drops out below xl,
                    so the agent name never gets scrolled out of view. */}
                <table className="w-full min-w-[600px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line-soft bg-sunken/40 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                      <th className="px-4 py-2">Agent</th>
                      <th className="px-4 py-2 text-right">Balance</th>
                      <th className="px-4 py-2 text-right">Volume</th>
                      <th className="px-4 py-2">Status</th>
                      <th className="px-4 py-2">Created At</th>
                      <th className="px-4 py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {pg.slice.map((a) => {
                      const pendingCount = stats.byStatus[a.id]?.pending ?? 0;
                      const vol = stats.volume[a.id] ?? 0;
                      return (
                        <tr key={a.id} className="transition-colors hover:bg-slate-50/70">
                          <td className="px-4 py-2">
                            <button onClick={() => router.push(profilePath(a))} className="flex w-full cursor-pointer items-center gap-2.5 text-left">
                              <Avatar name={a.name} size="xs" color={as.avatar} />
                              <div className="min-w-0">
                                <p className="flex items-center gap-1.5 truncate text-[13px] font-medium text-slate-900 hover:text-brand-700">
                                  {a.name}
                                  {pendingCount > 0 && (
                                    <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-px text-[10px] font-semibold text-amber-700">
                                      {pendingCount} pending
                                    </span>
                                  )}
                                </p>
                                <p className="truncate text-[11.5px] text-slate-500">{a.email}</p>
                              </div>
                            </button>
                          </td>
                          <td className="px-4 py-2 text-right">
                            <span className={cn("tnum block text-[13px] font-semibold", a.balance < 0 ? "text-amber-700" : "text-slate-900")}>
                              <Money amount={a.balance} />
                            </span>
                            {a.held > 0 && (
                              <span className="tnum block text-[11px] text-slate-400">
                                <Money amount={a.held} /> held
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2 text-right">
                            <span className="tnum text-[12.5px] text-slate-600">
                              <Money amount={vol} />
                            </span>
                          </td>
                          <td className="px-4 py-2">
                            <Badge
                              className={
                                a.is_active
                                  ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                                  : "bg-rose-50 text-rose-700 ring-rose-600/15"
                              }
                              dot={a.is_active ? "bg-emerald-500" : "bg-rose-500"}
                            >
                              {a.is_active ? "Active" : "Disabled"}
                            </Badge>
                          </td>
                          <td className="px-4 py-2 text-[12px] text-slate-500 whitespace-nowrap">
                            {formatDate(a.created_at)}
                          </td>
                          <td className="px-4 py-2 text-right">
                            <Menu items={rowMenu(a)} label={`Actions for ${a.name}`} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <Pagination {...pg} onChange={pg.setPage} unit="agents" />
          </Card>
        </div>
      </div>

      {canManageBalance && (
        <MoneyDrawer open={moneyTarget !== null} onClose={() => setMoneyTarget(null)} account={moneyTarget} initialDirection={moneyDir} />
      )}
      {canUpdateUsers && (
        <EditAccountDrawer open={editTarget !== null} onClose={() => setEditTarget(null)} account={editTarget} currentUser={user} />
      )}
      {canCreateUsers && (
        <CreateAccountDrawer
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          currentUser={user}
          defaultRole={user.role === "partner" ? "agent" : "partner"}
        />
      )}
      <UserRatesModal
        target={ratesTarget}
        onClose={() => setRatesTarget(null)}
        canEdit={canManageBalance || canUpdateUsers || user.role === "partner"}
      />
      {canDeleteUsers && (
        <DeleteAccountModal target={deleteTarget} onClose={() => setDeleteTarget(null)} />
      )}
    </>
  );
}
