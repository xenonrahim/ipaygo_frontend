"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useAppDispatch, useAppSelector, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import { startImpersonation } from "@/store/authSlice";
import {
  useGetUsersQuery,
  useImpersonateMutation,
  useReviewKYCMutation,
  useUpdateUserStatusMutation,
} from "@/store/apiSlice";
const CreateAccountDrawer = dynamic(() => import("./CreateAccountDrawer").then((m) => m.CreateAccountDrawer), { ssr: false });
const DeleteAccountModal = dynamic(() => import("./DeleteAccountModal").then((m) => m.DeleteAccountModal), { ssr: false });
const MoneyDrawer = dynamic(() => import("./MoneyDrawer").then((m) => m.MoneyDrawer), { ssr: false });
const EditAccountDrawer = dynamic(() => import("./EditAccountDrawer").then((m) => m.EditAccountDrawer), { ssr: false });
const UserRatesModal = dynamic(() => import("@/components/ui/UserRatesModal").then((m) => m.UserRatesModal), { ssr: false });
import { ConfirmModal } from "@/components/ui/ConfirmModal";
const SetPasswordModal = dynamic(() => import("@/components/ui/SetPasswordModal").then((m) => m.SetPasswordModal), { ssr: false });
import { Menu, type MenuItem } from "@/components/ui/Menu";
import { Icon } from "@/components/ui/Icons";
import { Pagination, usePagination } from "@/components/ui/Pagination";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { cn, formatDate, profilePath, roleStyle } from "@/lib/cn";
import { Money } from "@/components/ui/preview";
import type { User } from "@/store/authSlice";

const ROLE_TABS = [
  { value: "", label: "All" },
  { value: "merchant", label: "Merchants" },
  { value: "partner", label: "Partners" },
  { value: "agent", label: "Agents" },
];

export function DirectoryClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, canReadUsers, canCreateUsers, canUpdateUsers, canDeleteUsers } = usePermissions();
  const canManageBalance = useAppSelector((st) => st.auth.permissions.includes("balance:manage"));
  const [moneyTarget, setMoneyTarget] = useState<User | null>(null);
  const [moneyDir, setMoneyDir] = useState<"add" | "withdraw">("add");
  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<User | null>(null);
  const [ratesTarget, setRatesTarget] = useState<User | null>(null);
  const [kycConfirm, setKycConfirm] = useState<{
    user: User;
    status: "verified" | "pending";
  } | null>(null);

  const [roleFilter, setRoleFilter] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "disabled">("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);

  // The topbar pushes ?q=… here. The field stays locally editable after that,
  // so the URL value is adopted during render whenever it actually changes —
  // the documented alternative to syncing props into state with an effect.
  const urlQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(urlQuery);
  const [seenUrlQuery, setSeenUrlQuery] = useState(urlQuery);
  if (urlQuery !== seenUrlQuery) {
    setSeenUrlQuery(urlQuery);
    setQuery(urlQuery);
  }

  const { data, isLoading, isFetching } = useGetUsersQuery(
    { role: roleFilter || "gateway" },
    { skip: !canReadUsers }
  );
  const [updateStatus] = useUpdateUserStatusMutation();
  const [reviewKYC] = useReviewKYCMutation();
  const [impersonate] = useImpersonateMutation();
  const [impId, setImpId] = useState<number | null>(null);

  const users = useMemo(() => {
    let list = data?.users ?? [];
    if (status !== "all") {
      list = list.filter((u) => (status === "active" ? u.is_active : !u.is_active));
    }
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.partner_name ?? "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [data, status, query]);

  const pg = usePagination(users, 8);

  if (!user) return null;

  const isPartner = user.role === "partner";
  const isAdmin = user.role === "admin";

  const toggleStatus = async (id: number, name: string, next: boolean) => {
    setPendingId(id);
    try {
      await updateStatus({ id, is_active: next }).unwrap();
      dispatch(
        pushToast({
          tone: next ? "success" : "warning",
          title: next ? "Account enabled" : "Account disabled",
          body: `${name} ${next ? "can sign in again." : "can no longer sign in."}`,
        })
      );
      dispatch(
        notify({
          tone: next ? "success" : "warning",
          title: next ? `${name} enabled` : `${name} disabled`,
          body: next
            ? "The account was re-activated and sessions are allowed."
            : "The account was deactivated — existing tokens are rejected.",
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(
        pushToast({
          tone: "danger",
          title: "Update failed",
          body: e?.data?.error ?? "The gateway rejected this change.",
        })
      );
    } finally {
      setPendingId(null);
    }
  };

  const loginAs = async (id: number, name: string) => {
    setImpId(id);
    try {
      const session = await impersonate(id).unwrap();
      dispatch(startImpersonation(session));
      dispatch(
        pushToast({
          tone: "info",
          title: `Signed in as ${name}`,
          body: "You're now viewing the console as this user.",
        })
      );
      router.push("/overview");
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(
        pushToast({
          tone: "danger",
          title: "Could not sign in as user",
          body: e?.data?.error ?? "The gateway rejected this request.",
        })
      );
    } finally {
      setImpId(null);
    }
  };

  const activeCount = (data?.users ?? []).filter((u) => u.is_active).length;

  const toggleKyc = async (u: User, status: "verified" | "pending") => {
    setPendingId(u.id);
    try {
      await reviewKYC({ id: u.id, status }).unwrap();
      dispatch(pushToast({ tone: status === "verified" ? "success" : "info", title: status === "verified" ? "KYC verified" : "KYC set to pending", body: `${u.name} KYC updated.` }));
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "KYC update failed", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setPendingId(null);
    }
  };

  const rowMenu = (u: User): (MenuItem | "divider")[] => {
    const self = u.id === user.id;
    const items: (MenuItem | "divider")[] = [
      { label: "View profile", icon: <Icon.Eye width={15} height={15} />, onClick: () => router.push(profilePath(u)) },
      { label: "MFS & charge rates", icon: <Icon.Chart width={15} height={15} />, onClick: () => setRatesTarget(u) },
    ];
    if (canManageBalance) {
      items.push(
        { label: "Add money", icon: <Icon.Plus width={15} height={15} />, onClick: () => { setMoneyDir("add"); setMoneyTarget(u); } },
        { label: "Withdraw", icon: <Icon.ArrowDown width={15} height={15} />, onClick: () => { setMoneyDir("withdraw"); setMoneyTarget(u); } },
      );
    }
    if (canUpdateUsers) {
      items.push({ label: "Edit profile", icon: <Icon.Edit width={15} height={15} />, onClick: () => setEditTarget(u) });
    }
    if (isAdmin) {
      items.push({ label: "Change password", icon: <Icon.Lock width={15} height={15} />, onClick: () => setPasswordTarget(u) });
    }
    if (isAdmin && u.role !== "admin") {
      items.push({
        label: u.kyc_status === "verified" ? "Mark KYC pending" : "Verify KYC",
        icon: <Icon.Shield width={15} height={15} />,
        onClick: () =>
          setKycConfirm({
            user: u,
            status: u.kyc_status === "verified" ? "pending" : "verified",
          }),
        disabled: pendingId === u.id,
      });
    }
    if (isAdmin && !self && u.is_active) {
      items.push({ label: "Login as", icon: <Icon.Logout width={15} height={15} />, onClick: () => loginAs(u.id, u.name), disabled: impId === u.id });
    }
    if (canUpdateUsers && !self) {
      items.push("divider", {
        label: u.is_active ? "Block account" : "Unblock account",
        icon: <Icon.Power width={15} height={15} />,
        tone: u.is_active ? "danger" : "default",
        onClick: () => toggleStatus(u.id, u.name, !u.is_active),
        disabled: pendingId === u.id,
      });
    }
    if (canDeleteUsers && !self) {
      if (!canUpdateUsers) items.push("divider");
      items.push({
        label: "Delete permanently",
        icon: <Icon.X width={15} height={15} />,
        tone: "danger",
        onClick: () => setDeleteTarget(u),
      });
    }
    return items;
  };

  return (
    <>
      <PageHeader
        title={isPartner ? "My agents" : "Directory"}
        icon={<Icon.Users width={20} height={20} />}
        description={
          isPartner
            ? "Every agent operating under your partner account."
            : "All accounts on the gateway, with the role and status attached to each."
        }
        action={
          canCreateUsers ? (
            <Button
              variant="primary"
              icon={<Icon.Plus width={16} height={16} />}
              onClick={() => setDrawerOpen(true)}
            >
              {isPartner ? "Add agent" : "Create account"}
            </Button>
          ) : undefined
        }
      />

      <Card>
        {/* ------------------------------------------------- Toolbar */}
        <div className="flex flex-col gap-3 border-b border-line-soft p-4 lg:flex-row lg:items-center lg:justify-between">
          {!isPartner ? (
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-sunken p-1">
              {ROLE_TABS.map((t) => (
                <button
                  key={t.value}
                  onClick={() => setRoleFilter(t.value)}
                  className={cn(
                    "cursor-pointer rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-all duration-150",
                    roleFilter === t.value
                      ? "bg-white text-slate-900 shadow-card"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-slate-500">
              <span className="font-semibold text-slate-900">{activeCount}</span>{" "}
              active of {data?.users.length ?? 0}
            </p>
          )}

          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-1 sm:items-center lg:max-w-md lg:justify-end">
            <div className="relative w-full sm:flex-1 lg:max-w-[240px]">
              <Icon.Search
                width={16}
                height={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name, email or partner…"
                aria-label="Filter accounts"
                className="h-9.5 w-full rounded-lg border border-line bg-white pl-9 pr-8 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all duration-150 hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700"
                >
                  <Icon.X width={14} height={14} />
                </button>
              )}
            </div>

            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
              className="w-full sm:w-[130px]"
              aria-label="Filter by status"
            >
              <option value="all">All status</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </Select>
          </div>
        </div>

        {/* --------------------------------------------------- Table */}
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <EmptyState
            icon={<Icon.Search width={20} height={20} />}
            title={query || status !== "all" ? "No matching accounts" : "No accounts yet"}
            body={
              query || status !== "all"
                ? "Try a different search term or clear the filters."
                : "Create the first account to populate the directory."
            }
            action={
              query || status !== "all" ? (
                <Button
                  onClick={() => {
                    setQuery("");
                    setStatus("all");
                    setRoleFilter("");
                  }}
                >
                  Clear filters
                </Button>
              ) : canCreateUsers ? (
                <Button variant="primary" onClick={() => setDrawerOpen(true)}>
                  Create account
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="h-scroll overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40">
                  {["Account", "Role", "Balance", "Status", "Joined", "Actions"].map(
                    (h, i) => (
                      <th
                        key={h || i}
                        className={cn(
                          "px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500",
                          i === 5 && "text-right"
                        )}
                      >
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody
                className={cn(
                  "divide-y divide-line-soft transition-opacity",
                  isFetching && "opacity-60"
                )}
              >
                {pg.slice.map((u) => {
                  const s = roleStyle(u.role);
                  const self = u.id === user.id;
                  return (
                    <tr key={u.id} className="group transition-colors hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={u.name} size="sm" color={s.avatar} />
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 text-[13.5px] font-medium text-slate-900">
                              <button onClick={() => router.push(profilePath(u))} className="cursor-pointer truncate hover:text-brand-700">{u.name}</button>
                              {self && (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-500">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="truncate text-[12px] text-slate-500">
                              {u.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3">
                        <Badge className={s.badge} dot={s.dot}>
                          {s.label}
                        </Badge>
                      </td>

                      <td className="px-5 py-3">
                        <p className={cn(
                          "tnum text-[13px] font-semibold",
                          u.balance < 0 ? "text-rose-600" : u.balance > 0 ? "text-slate-900" : "text-slate-400"
                        )}>
                          <Money amount={u.balance} />
                        </p>
                        {u.credit_limit > 0 && (
                          <p className="text-[11px] text-slate-400">
                            limit <Money amount={u.credit_limit} />
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-3">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 text-[12.5px] font-medium",
                            u.is_active ? "text-emerald-700" : "text-rose-600"
                          )}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              u.is_active ? "bg-emerald-500" : "bg-rose-500"
                            )}
                          />
                          {u.is_active ? "Active" : "Disabled"}
                        </span>
                      </td>

                      <td className="px-5 py-3 text-[12.5px] text-slate-500">
                        {formatDate(u.created_at)}
                      </td>

                      <td className="px-5 py-3">
                        <div className="flex justify-end"><Menu items={rowMenu(u)} /></div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination {...pg} onChange={pg.setPage} unit="accounts" />
      </Card>

      {canCreateUsers && (
        <CreateAccountDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          currentUser={user}
        />
      )}

      {canManageBalance && (
        <MoneyDrawer
          open={moneyTarget !== null}
          onClose={() => setMoneyTarget(null)}
          account={moneyTarget}
          initialDirection={moneyDir}
        />
      )}

      {canUpdateUsers && (
        <EditAccountDrawer
          open={editTarget !== null}
          onClose={() => setEditTarget(null)}
          account={editTarget}
          currentUser={user}
        />
      )}

      <UserRatesModal
        target={ratesTarget}
        onClose={() => setRatesTarget(null)}
        canEdit={canManageBalance || canUpdateUsers}
      />
      {canDeleteUsers && (
        <DeleteAccountModal target={deleteTarget} onClose={() => setDeleteTarget(null)} />
      )}

      <ConfirmModal
        open={kycConfirm !== null}
        onClose={() => setKycConfirm(null)}
        title={kycConfirm?.status === "verified" ? "Verify KYC" : "Mark KYC pending"}
        description={
          kycConfirm
            ? kycConfirm.status === "verified"
              ? `Approve and verify KYC for ${kycConfirm.user.name}?`
              : `Reset ${kycConfirm.user.name}'s KYC status back to pending?`
            : ""
        }
        confirmLabel={kycConfirm?.status === "verified" ? "Confirm verify" : "Confirm"}
        tone={kycConfirm?.status === "verified" ? "primary" : "warning"}
        loading={kycConfirm !== null && pendingId === kycConfirm.user.id}
        onConfirm={async () => {
          if (!kycConfirm) return;
          const { user: targetUser, status } = kycConfirm;
          setKycConfirm(null);
          await toggleKyc(targetUser, status);
        }}
      />
      {isAdmin && (
        <SetPasswordModal user={passwordTarget} onClose={() => setPasswordTarget(null)} />
      )}
    </>
  );
}
