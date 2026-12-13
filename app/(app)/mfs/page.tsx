"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useAddUserMFSMutation,
  useDeleteMFSMutation,
  useGetAllMFSQuery,
  useGetMFSProvidersQuery,
  useGetUserMFSQuery,
  useGetUsersQuery,
  useToggleMFSMutation,
  useUpdateMFSLimitsMutation,
  type MFSAccount,
  type MFSProvider,
  type MFSType,
} from "@/store/apiSlice";
import { MFS_PROVIDER_STYLE } from "@/components/ui/MfsAccountsCard";
import { Drawer } from "@/components/ui/Drawer";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Modal } from "@/components/ui/Modal";
import { Icon } from "@/components/ui/Icons";
import { Menu } from "@/components/ui/Menu";
import { Money } from "@/components/ui/preview";
import { Pagination, usePagination } from "@/components/ui/Pagination";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Skeleton,
  StatCard,
} from "@/components/ui/primitives";
import { cn, formatDate, mfsTypeLabel, profilePath, roleStyle } from "@/lib/cn";

type ProviderTab = "" | MFSProvider;
type TypeFilter = "" | MFSType;
type StatusFilter = "all" | "pending" | "active" | "paused" | "rejected";
type RoleFilter = "" | "agent" | "partner";

interface NumberLimit {
  minAmount: string;
  maxAmount: string;
  dailyLimit: string;
}

const FALLBACK_LIMIT: NumberLimit = { minAmount: "10", maxAmount: "25000", dailyLimit: "200000" };

export default function MfsPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, has } = usePermissions();
  const isSelfAgent = user?.role === "agent";
  const canManage = isSelfAgent || has("balance:manage", "users:update", "agents:manage");

  const { data: allMfsData, isLoading: loadingAll } = useGetAllMFSQuery(undefined, {
    skip: !user || isSelfAgent,
  });
  const { data: myMfsData, isLoading: loadingMine } = useGetUserMFSQuery(user?.id ?? 0, {
    skip: !user || !isSelfAgent,
  });
  const isLoading = isSelfAgent ? loadingMine : loadingAll;
  const { data: providersData } = useGetMFSProvidersQuery();
  const { data: usersData } = useGetUsersQuery({ role: "gateway" }, { skip: isSelfAgent || !canManage });
  const [addMFS, { isLoading: adding }] = useAddUserMFSMutation();
  const [toggleMFS] = useToggleMFSMutation();
  const [updateMFSLimits, { isLoading: savingLimits }] = useUpdateMFSLimitsMutation();
  const [deleteMFS] = useDeleteMFSMutation();

  const [providerTab, setProviderTab] = useState<ProviderTab>("");
  const [typeF, setTypeF] = useState<TypeFilter>("");
  const [statusF, setStatusF] = useState<StatusFilter>("all");
  const [roleF, setRoleF] = useState<RoleFilter>("");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [mfsConfirm, setMfsConfirm] = useState<{
    acc: MFSAccount;
    action: "approved" | "rejected";
  } | null>(null);

  // Add MFS Drawer state
  const [addOpen, setAddOpen] = useState(false);
  const [ownerId, setOwnerId] = useState("");
  const [provider, setProvider] = useState<MFSProvider>("bkash");
  const [accountType, setAccountType] = useState<MFSType>("p2p");
  const [number, setNumber] = useState("");
  const [label, setLabel] = useState("");
  const [addLimits, setAddLimits] = useState<NumberLimit>(FALLBACK_LIMIT);
  const [addErr, setAddErr] = useState<string | null>(null);

  const [limitEditAcc, setLimitEditAcc] = useState<MFSAccount | null>(null);
  const [limitDraft, setLimitDraft] = useState<NumberLimit>(FALLBACK_LIMIT);

  const getOpDefaults = (pCode: string, chType: MFSType = accountType): NumberLimit => {
    const found = (providersData?.providers ?? []).find((x) => x.code === pCode);
    if (!found) return FALLBACK_LIMIT;
    const fbMin = found.min_amount ?? 10;
    const fbMax = found.max_amount ?? 25000;
    const fbDaily = found.daily_limit ?? 200000;
    if (chType === "p2c") {
      return {
        minAmount: String(found.p2c_min_amount || fbMin),
        maxAmount: String(found.p2c_max_amount || fbMax),
        dailyLimit: String(found.p2c_daily_limit || fbDaily),
      };
    }
    if (chType === "p2a") {
      return {
        minAmount: String(found.p2a_min_amount || fbMin),
        maxAmount: String(found.p2a_max_amount || fbMax),
        dailyLimit: String(found.p2a_daily_limit || fbDaily),
      };
    }
    return {
      minAmount: String(found.p2p_min_amount || fbMin),
      maxAmount: String(found.p2p_max_amount || fbMax),
      dailyLimit: String(found.p2p_daily_limit || fbDaily),
    };
  };

  const all = useMemo(
    () => (isSelfAgent ? myMfsData?.accounts ?? [] : allMfsData?.accounts ?? []),
    [isSelfAgent, myMfsData, allMfsData]
  );
  const eligibleOwners = useMemo(
    () => (usersData?.users ?? []).filter((u) => u.role === "agent" || u.role === "partner"),
    [usersData]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((a) => {
      if (providerTab && a.provider !== providerTab) return false;
      if (typeF && (a.account_type || "p2p") !== typeF) return false;
      if (statusF === "pending" && a.status !== "pending") return false;
      if (statusF === "rejected" && a.status !== "rejected") return false;
      if (statusF === "active" && (!a.is_active || (a.status && a.status !== "approved"))) return false;
      if (statusF === "paused" && (a.is_active || a.status === "pending" || a.status === "rejected")) return false;
      if (roleF && a.owner_role !== roleF) return false;
      if (
        q &&
        !a.number.toLowerCase().includes(q) &&
        !(a.label ?? "").toLowerCase().includes(q) &&
        !(a.owner_name ?? "").toLowerCase().includes(q) &&
        !(a.owner_partner_name ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [all, providerTab, typeF, statusF, roleF, query]);

  const pg = usePagination(rows, 12);

  if (!user) return null;

  const pendingCount = all.filter((a) => a.status === "pending").length;
  const activeCount = all.filter((a) => a.is_active && (!a.status || a.status === "approved")).length;
  const bkashCount = all.filter((a) => a.provider === "bkash").length;
  const nagadCount = all.filter((a) => a.provider === "nagad").length;
  const rocketCount = all.filter((a) => a.provider === "rocket").length;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddErr(null);
    const uid = isSelfAgent ? user.id : Number(ownerId);
    if (!uid) {
      setAddErr("Select an agent or partner.");
      return;
    }
    if (!number.trim()) {
      setAddErr("Enter a mobile number.");
      return;
    }
    try {
      await addMFS({
        userId: uid,
        provider,
        account_type: accountType,
        number: number.trim(),
        label: label.trim(),
        min_amount: Number(addLimits.minAmount || 10),
        max_amount: Number(addLimits.maxAmount || 25000),
        daily_limit: Number(addLimits.dailyLimit || 200000),
      }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "MFS number added",
          body: `${MFS_PROVIDER_STYLE[provider].label} · ${number.trim()}`,
        })
      );
      setOwnerId("");
      setNumber("");
      setLabel("");
      setAddLimits(getOpDefaults(provider));
      setAddOpen(false);
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      setAddErr(e?.data?.error ?? "Could not add MFS number.");
    }
  };

  const handleToggle = async (acc: MFSAccount) => {
    setBusyId(acc.id);
    try {
      await toggleMFS({ id: acc.id, is_active: !acc.is_active }).unwrap();
      dispatch(
        pushToast({
          tone: acc.is_active ? "warning" : "success",
          title: acc.is_active ? "Number paused" : "Number activated",
          body: acc.number,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Update failed", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (acc: MFSAccount) => {
    setBusyId(acc.id);
    try {
      await deleteMFS(acc.id).unwrap();
      dispatch(pushToast({ tone: "info", title: "MFS number removed", body: acc.number }));
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Remove failed", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHeader
        title={isSelfAgent ? "My MFS accounts" : "MFS numbers"}
        description={
          isSelfAgent
            ? "Your bKash, Nagad & Rocket cash-point numbers for receiving deposits and sending payouts."
            : "All registered bKash, Nagad & Rocket cash points across agents and partners."
        }
        icon={<Icon.Card width={20} height={20} />}
        action={
          canManage ? (
            <Button
              variant="primary"
              icon={<Icon.Plus width={16} height={16} />}
              onClick={() => {
                setAddLimits(getOpDefaults(provider));
                setAddOpen(true);
              }}
            >
              Add MFS number
            </Button>
          ) : undefined
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total MFS numbers"
          value={all.length}
          icon={<Icon.Card width={18} height={18} />}
          tone="brand"
          footnote={`${activeCount} active · ${pendingCount} pending`}
        />
        <StatCard label="bKash" value={bkashCount} icon={<Icon.Link width={18} height={18} />} tone="amber" footnote="cash points" />
        <StatCard label="Nagad" value={nagadCount} icon={<Icon.Link width={18} height={18} />} tone="emerald" footnote="cash points" />
        <StatCard label="Rocket" value={rocketCount} icon={<Icon.Link width={18} height={18} />} tone="violet" footnote="cash points" />
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-line-soft p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-sunken p-1">
            {(
              [
                { value: "", label: "All" },
                { value: "bkash", label: "bKash" },
                { value: "nagad", label: "Nagad" },
                { value: "rocket", label: "Rocket" },
              ] as const
            ).map((t) => (
              <button
                key={t.label}
                onClick={() => setProviderTab(t.value)}
                className={cn(
                  "cursor-pointer rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-all",
                  providerTab === t.value ? "bg-white text-slate-900 shadow-card" : "text-slate-500 hover:text-slate-800"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-1 sm:flex-wrap sm:items-center lg:justify-end">
            <Select value={typeF} onChange={(e) => setTypeF(e.target.value as TypeFilter)} className="w-full sm:w-[140px]">
              <option value="">All types</option>
              <option value="p2p">Personal</option>
              <option value="p2c">Merchant</option>
              <option value="p2a">Agent</option>
            </Select>
            {!isSelfAgent && (
              <Select value={roleF} onChange={(e) => setRoleF(e.target.value as RoleFilter)} className="w-full sm:w-[140px]">
                <option value="">All owners</option>
                <option value="agent">Agents</option>
                <option value="partner">Partners</option>
              </Select>
            )}
            <Select value={statusF} onChange={(e) => setStatusF(e.target.value as StatusFilter)} className="w-full sm:w-[150px]">
              <option value="all">All status</option>
              <option value="pending">Pending ({pendingCount})</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="rejected">Rejected</option>
            </Select>
            <div className="relative w-full sm:flex-1 lg:w-[240px] lg:flex-none">
              <Icon.Search width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search number, owner, label…"
                className="h-9.5 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
              />
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : pg.total === 0 ? (
          <EmptyState
            icon={<Icon.Card width={20} height={20} />}
            title={all.length === 0 ? "No MFS numbers registered" : "No matching MFS numbers"}
            body={
              all.length === 0
                ? "Register a bKash, Nagad, or Rocket number for an agent or partner."
                : "Adjust your filters or search query."
            }
            action={
              canManage && all.length === 0 ? (
                <Button variant="primary" onClick={() => setAddOpen(true)}>
                  Add MFS number
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="h-scroll overflow-x-auto">
            <table className={cn("w-full border-collapse text-left", isSelfAgent ? "min-w-[600px]" : "min-w-[860px]")}>
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-5 py-2.5">MFS Number</th>
                  <th className="px-5 py-2.5">Provider</th>
                  {!isSelfAgent && <th className="px-5 py-2.5">Owner</th>}
                  {!isSelfAgent && <th className="px-5 py-2.5 text-right">Owner Balance</th>}
                  <th className="px-4 py-2.5">Limits (BDT)</th>
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5">Added</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {pg.slice.map((acc) => {
                  const ps = MFS_PROVIDER_STYLE[acc.provider] ?? MFS_PROVIDER_STYLE.bkash;
                  const rs = roleStyle(acc.owner_role ?? "agent");
                  const busy = busyId === acc.id;
                  const lim = {
                    minAmount: String(acc.min_amount ?? 10),
                    maxAmount: String(acc.max_amount ?? 25000),
                    dailyLimit: String(acc.daily_limit ?? 200000),
                  };
                  return (
                    <tr key={acc.id} className={cn("transition-colors hover:bg-slate-50/70", !acc.is_active && "opacity-70")}>
                      <td className="px-5 py-3">
                        <p className="font-mono text-[13.5px] font-semibold text-slate-900">{acc.number}</p>
                        {acc.label && <p className="text-[11.5px] text-slate-500">{acc.label}</p>}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-1.5">
                          <Badge className={ps.cls} dot={ps.dot}>
                            {ps.label}
                          </Badge>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase text-slate-600">
                            {mfsTypeLabel(acc.account_type)}
                          </span>
                        </div>
                      </td>
                      {!isSelfAgent && (
                        <>
                          <td className="px-5 py-3">
                            <button
                              onClick={() => router.push(profilePath({ id: acc.user_id, name: acc.owner_name, role: acc.owner_role }))}
                              className="flex cursor-pointer items-center gap-2.5 text-left"
                            >
                              <Avatar name={acc.owner_name ?? "User"} size="xs" color={rs.avatar} />
                              <div className="min-w-0">
                                <p className="truncate text-[13px] font-medium text-slate-900 hover:text-brand-700">
                                  {acc.owner_name}
                                </p>
                                <p className="truncate text-[11px] text-slate-400">
                                  {rs.label}
                                  {acc.owner_partner_name ? ` · under ${acc.owner_partner_name}` : ""}
                                </p>
                              </div>
                            </button>
                          </td>
                          <td className="whitespace-nowrap px-5 py-3 text-right">
                            <span className={cn("tnum font-semibold", (acc.owner_balance ?? 0) < 0 ? "text-amber-700" : "text-slate-900")}>
                              <Money amount={acc.owner_balance ?? 0} />
                            </span>
                          </td>
                        </>
                      )}
                      <td className="whitespace-nowrap px-4 py-3 text-[12px]">
                        <p className="tnum font-medium text-slate-800">
                          ৳{Number(lim.minAmount || 0).toLocaleString()} – ৳{Number(lim.maxAmount || 0).toLocaleString()}
                        </p>
                        <p className="tnum text-[11px] text-slate-400">
                          Daily: ৳{Number(lim.dailyLimit || 0).toLocaleString()}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3">
                        {acc.status === "pending" ? (
                          <Badge className="bg-amber-50 text-amber-700 ring-amber-600/20" dot="bg-amber-500">
                            Pending approval
                          </Badge>
                        ) : acc.status === "rejected" ? (
                          <Badge className="bg-rose-50 text-rose-700 ring-rose-600/20" dot="bg-rose-500">
                            Rejected
                          </Badge>
                        ) : (
                          <Badge
                            className={
                              acc.is_active
                                ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                                : "bg-slate-100 text-slate-600 ring-slate-500/15"
                            }
                            dot={acc.is_active ? "bg-emerald-500" : "bg-slate-400"}
                          >
                            {acc.is_active ? "Active" : "Paused"}
                          </Badge>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-[12px] text-slate-500">
                        {formatDate(acc.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        {canManage ? (
                          <Menu
                            label={`Actions for ${acc.number}`}
                            items={[
                              ...(!isSelfAgent
                                ? [
                                    {
                                      label: "View owner profile",
                                      icon: <Icon.Eye width={15} height={15} />,
                                      onClick: () => router.push(profilePath({ id: acc.user_id, name: acc.owner_name, role: acc.owner_role })),
                                    },
                                  ]
                                : []),
                              {
                                label: "Edit limits",
                                icon: <Icon.Edit width={15} height={15} />,
                                onClick: () => {
                                  setLimitDraft({
                                    minAmount: String(acc.min_amount ?? 10),
                                    maxAmount: String(acc.max_amount ?? 25000),
                                    dailyLimit: String(acc.daily_limit ?? 200000),
                                  });
                                  setLimitEditAcc(acc);
                                },
                              },
                              ...(acc.status === "pending" && user.role === "admin"
                                ? [
                                    {
                                      label: "Approve number",
                                      icon: <Icon.Check width={15} height={15} />,
                                      onClick: () => setMfsConfirm({ acc, action: "approved" }),
                                      disabled: busy,
                                    },
                                    {
                                      label: "Reject number",
                                      icon: <Icon.Alert width={15} height={15} />,
                                      tone: "danger" as const,
                                      onClick: () => setMfsConfirm({ acc, action: "rejected" }),
                                      disabled: busy,
                                    },
                                  ]
                                : (!acc.status || acc.status === "approved")
                                ? [
                                    {
                                      label: acc.is_active ? "Pause number" : "Activate number",
                                      icon: <Icon.Power width={15} height={15} />,
                                      onClick: () => handleToggle(acc),
                                      disabled: busy,
                                    },
                                  ]
                                : []),
                              "divider",
                              {
                                label: "Remove number",
                                icon: <Icon.Alert width={15} height={15} />,
                                tone: "danger",
                                onClick: () => handleDelete(acc),
                                disabled: busy,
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

        <Pagination {...pg} onChange={pg.setPage} unit="numbers" />
      </Card>

      <Drawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add MFS number"
        subtitle={
          isSelfAgent
            ? "Register a bKash, Nagad, or Rocket number under your account."
            : "Register a bKash, Nagad, or Rocket cash point for an agent or partner."
        }
      >
        <form onSubmit={handleAdd} className="space-y-4">
          {!isSelfAgent && (
            <Field label="Agent / Partner" required>
              <Select value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
                <option value="">Select owner…</option>
                {eligibleOwners.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({roleStyle(o.role).label})
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="Provider" required>
            <Select
              value={provider}
              onChange={(e) => {
                const nextP = e.target.value as MFSProvider;
                setProvider(nextP);
                setAddLimits(getOpDefaults(nextP, accountType));
              }}
            >
              <option value="bkash">bKash</option>
              <option value="nagad">Nagad</option>
              <option value="rocket">Rocket</option>
            </Select>
          </Field>
          <Field label="Account type" required>
            <Select
              value={accountType}
              onChange={(e) => {
                const nextType = e.target.value as MFSType;
                setAccountType(nextType);
                setAddLimits(getOpDefaults(provider, nextType));
              }}
            >
              <option value="p2p">Personal</option>
              <option value="p2c">Merchant</option>
              <option value="p2a">Agent</option>
            </Select>
          </Field>
          <Field label="Mobile number" required>
            <Input
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="017XXXXXXXX"
              className="font-mono"
            />
          </Field>
          <Field label="Label" hint="optional">
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Counter 1"
            />
          </Field>
          <div>
            <p className="mb-1.5 text-[12px] font-medium text-slate-700">
              Number limits (BDT)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Min">
                <Input
                  type="number"
                  min="0"
                  value={addLimits.minAmount}
                  onChange={(e) => setAddLimits((p) => ({ ...p, minAmount: e.target.value }))}
                  className="font-mono"
                />
              </Field>
              <Field label="Max">
                <Input
                  type="number"
                  min="0"
                  value={addLimits.maxAmount}
                  onChange={(e) => setAddLimits((p) => ({ ...p, maxAmount: e.target.value }))}
                  className="font-mono"
                />
              </Field>
              <Field label="Daily">
                <Input
                  type="number"
                  min="0"
                  value={addLimits.dailyLimit}
                  onChange={(e) => setAddLimits((p) => ({ ...p, dailyLimit: e.target.value }))}
                  className="font-mono"
                />
              </Field>
            </div>
          </div>
          {addErr && <p className="text-[12.5px] font-medium text-rose-600">{addErr}</p>}
          <Button type="submit" variant="primary" loading={adding} className="w-full">
            Save cash point
          </Button>
        </form>
      </Drawer>

      <Modal
        open={limitEditAcc !== null}
        onClose={() => setLimitEditAcc(null)}
        title="Edit MFS number limits"
        subtitle={
          limitEditAcc
            ? `${MFS_PROVIDER_STYLE[limitEditAcc.provider]?.label ?? limitEditAcc.provider} · ${limitEditAcc.number}`
            : undefined
        }
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!limitEditAcc) return;
            try {
              await updateMFSLimits({
                id: limitEditAcc.id,
                min_amount: Number(limitDraft.minAmount || 0),
                max_amount: Number(limitDraft.maxAmount || 25000),
                daily_limit: Number(limitDraft.dailyLimit || 200000),
              }).unwrap();
              dispatch(
                pushToast({
                  tone: "success",
                  title: "Number limits updated",
                  body: limitEditAcc.number,
                })
              );
              setLimitEditAcc(null);
            } catch (err: unknown) {
              const e2 = err as { data?: { error?: string } };
              dispatch(
                pushToast({
                  tone: "danger",
                  title: "Update failed",
                  body: e2?.data?.error ?? "Invalid limits.",
                })
              );
            }
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Min amount (৳)">
              <Input
                type="number"
                min="0"
                value={limitDraft.minAmount}
                onChange={(e) => setLimitDraft((p) => ({ ...p, minAmount: e.target.value }))}
                className="font-mono"
              />
            </Field>
            <Field label="Max amount (৳)">
              <Input
                type="number"
                min="0"
                value={limitDraft.maxAmount}
                onChange={(e) => setLimitDraft((p) => ({ ...p, maxAmount: e.target.value }))}
                className="font-mono"
              />
            </Field>
            <Field label="Daily limit (৳)">
              <Input
                type="number"
                min="0"
                value={limitDraft.dailyLimit}
                onChange={(e) => setLimitDraft((p) => ({ ...p, dailyLimit: e.target.value }))}
                className="font-mono"
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setLimitEditAcc(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingLimits}>
              Save limits
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={mfsConfirm !== null}
        onClose={() => setMfsConfirm(null)}
        title={mfsConfirm?.action === "approved" ? "Approve MFS number" : "Reject MFS number"}
        description={
          mfsConfirm
            ? mfsConfirm.action === "approved"
              ? `Approve ${mfsConfirm.acc.number} for ${mfsConfirm.acc.owner_name ?? "this account"} and make it active?`
              : `Reject ${mfsConfirm.acc.number} for ${mfsConfirm.acc.owner_name ?? "this account"}?`
            : ""
        }
        confirmLabel={mfsConfirm?.action === "approved" ? "Confirm approve" : "Confirm reject"}
        tone={mfsConfirm?.action === "approved" ? "primary" : "danger"}
        loading={mfsConfirm !== null && busyId === mfsConfirm.acc.id}
        onConfirm={async () => {
          if (!mfsConfirm) return;
          const { acc, action } = mfsConfirm;
          setMfsConfirm(null);
          setBusyId(acc.id);
          try {
            await toggleMFS({ id: acc.id, is_active: action === "approved", status: action }).unwrap();
            dispatch(
              pushToast({
                tone: action === "approved" ? "success" : "warning",
                title: action === "approved" ? "Number approved" : "Number rejected",
                body: acc.number,
              })
            );
          } catch (err: unknown) {
            const e = err as { data?: { error?: string } };
            dispatch(pushToast({ tone: "danger", title: "Action failed", body: e?.data?.error ?? "Rejected." }));
          } finally {
            setBusyId(null);
          }
        }}
      />
    </>
  );
}
