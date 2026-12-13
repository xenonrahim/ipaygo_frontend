"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useDeletePartnerAgentMFSChargeMutation,
  useDeleteUserMFSChargeMutation,
  useGetPartnerAgentMFSChargesQuery,
  useGetUserMFSChargesQuery,
  useGetUsersQuery,
  useUpsertPartnerAgentMFSChargeMutation,
  useUpsertUserMFSChargeMutation,
  type ChargeRates,
  type MFSProvider,
  type MFSType,
} from "@/store/apiSlice";
import { ChargesTabs } from "@/components/ui/ChargesTabs";
import { MfsRateMatrix } from "@/components/ui/MfsRateMatrix";
import { MFS_PROVIDER_STYLE } from "@/components/ui/MfsAccountsCard";
import { Icon } from "@/components/ui/Icons";
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  PageHeader,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { cn, profilePath, roleStyle } from "@/lib/cn";

const ROLE_FILTERS = [
  { value: "", label: "All" },
  { value: "merchant", label: "Merchants" },
  { value: "partner", label: "Partners" },
  { value: "agent", label: "Agents" },
] as const;

function UserChargesContent() {
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const initialUserId = Number(searchParams.get("userId")) || null;

  const { user, has } = usePermissions();
  const isPartner = user?.role === "partner";
  const canEditAdmin = has("balance:manage", "users:update");

  const [roleF, setRoleF] = useState<string>(isPartner ? "agent" : "");
  const [pickedId, setPickedId] = useState<number | null>(initialUserId);
  const [partnerMode, setPartnerMode] = useState<"own" | "agent-default">("own");
  const [selfAgentDefault, setSelfAgentDefault] = useState<boolean>(false);

  const { data: usersData, isLoading: loadingUsers } = useGetUsersQuery({
    role: roleF || "gateway",
  });

  const usersList = useMemo(() => usersData?.users ?? [], [usersData]);

  const selectedId =
    pickedId !== null && usersList.some((u) => u.id === pickedId)
      ? pickedId
      : usersList[0]?.id ?? null;

  const selectedUser = usersList.find((u) => u.id === selectedId) ?? null;

  const showPartnerAgentDefaults =
    (isPartner && selfAgentDefault) ||
    (selectedUser?.role === "partner" && partnerMode === "agent-default");

  const activePartnerId = isPartner && selfAgentDefault ? user?.id ?? 0 : selectedUser?.id ?? 0;

  const { data: userRatesData, isFetching: loadingRates } = useGetUserMFSChargesQuery(
    selectedId ?? 0,
    { skip: !selectedId || showPartnerAgentDefaults }
  );

  const { data: partnerAgentData, isFetching: loadingPartnerDefaults } =
    useGetPartnerAgentMFSChargesQuery(activePartnerId, {
      skip: !activePartnerId || !showPartnerAgentDefaults,
    });

  const [upsertUserMFS] = useUpsertUserMFSChargeMutation();
  const [deleteUserMFS] = useDeleteUserMFSChargeMutation();
  const [upsertPartnerAgentMFS] = useUpsertPartnerAgentMFSChargeMutation();
  const [deletePartnerAgentMFS] = useDeletePartnerAgentMFSChargeMutation();

  if (!user) return null;

  const canEditSelected =
    canEditAdmin ||
    (isPartner && selfAgentDefault) ||
    (isPartner && selectedUser?.role === "agent" && selectedUser?.partner_id === user.id) ||
    (isPartner && showPartnerAgentDefaults && selectedUser?.id === user.id);

  const handleSave = async (provider: MFSProvider, mfs_type: MFSType, rates: ChargeRates) => {
    const targetName = isPartner && selfAgentDefault ? user.name : selectedUser?.name;
    if (!showPartnerAgentDefaults && !selectedUser) return;
    if (showPartnerAgentDefaults && !activePartnerId) return;
    try {
      if (showPartnerAgentDefaults) {
        await upsertPartnerAgentMFS({
          partnerId: activePartnerId,
          provider,
          mfs_type,
          ...rates,
        }).unwrap();
        dispatch(
          pushToast({
            tone: "success",
            title: "Partner agent default saved",
            body: `${targetName}'s agents · ${MFS_PROVIDER_STYLE[provider].label} ${mfs_type.toUpperCase()}`,
          })
        );
      } else if (selectedUser) {
        await upsertUserMFS({ id: selectedUser.id, provider, mfs_type, ...rates }).unwrap();
        dispatch(
          pushToast({
            tone: "success",
            title: "User rate saved",
            body: `${selectedUser.name} · ${MFS_PROVIDER_STYLE[provider].label} ${mfs_type.toUpperCase()}`,
          })
        );
      }
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Save failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  const handleReset = async (provider: MFSProvider, mfs_type: MFSType) => {
    const targetName = isPartner && selfAgentDefault ? user.name : selectedUser?.name;
    if (!showPartnerAgentDefaults && !selectedUser) return;
    if (showPartnerAgentDefaults && !activePartnerId) return;
    try {
      if (showPartnerAgentDefaults) {
        await deletePartnerAgentMFS({
          partnerId: activePartnerId,
          provider,
          mfs_type,
        }).unwrap();
        dispatch(
          pushToast({
            tone: "info",
            title: "Agent default cleared",
            body: `${targetName}'s agents · ${MFS_PROVIDER_STYLE[provider].label} ${mfs_type.toUpperCase()}`,
          })
        );
      } else if (selectedUser) {
        await deleteUserMFS({ id: selectedUser.id, provider, mfs_type }).unwrap();
        dispatch(
          pushToast({
            tone: "info",
            title: "Override cleared",
            body: `${selectedUser.name} · ${MFS_PROVIDER_STYLE[provider].label} ${mfs_type.toUpperCase()}`,
          })
        );
      }
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Clear failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  const activeRows = showPartnerAgentDefaults
    ? partnerAgentData?.charges ?? []
    : userRatesData?.charges ?? [];

  const activeLimits = showPartnerAgentDefaults
    ? partnerAgentData?.partner_limits
    : userRatesData?.partner_limits;

  const customCount = activeRows.length;

  return (
    <>
      <PageHeader
        title="User-based rates"
        description="Search and pick any Merchant, Partner, or Agent to customize their MFS + Type rates."
        icon={<Icon.Users width={20} height={20} />}
      />

      <ChargesTabs />

      <div className="space-y-4">
        {/* Compact Unified Account Switcher + Selected User Bar */}
        <Card className="p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Left: Selected User Info (or skeleton) */}
            {loadingUsers ? (
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
            ) : selectedUser ? (
              <div className="flex min-w-0 items-center gap-3">
                <Avatar
                  name={selectedUser.name}
                  size="md"
                  color={roleStyle(selectedUser.role).avatar}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-[15px] font-semibold text-slate-900">
                      {selectedUser.name}
                    </h2>
                    <Badge
                      className={roleStyle(selectedUser.role).badge}
                      dot={roleStyle(selectedUser.role).dot}
                    >
                      {roleStyle(selectedUser.role).label}
                    </Badge>
                    {selectedUser.partner_name && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        Partner: {selectedUser.partner_name}
                      </span>
                    )}
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-700">
                      {customCount}/9 rules
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[12px] text-slate-500">
                    {selectedUser.email}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-[13px] text-slate-500">No matching accounts</p>
            )}

            {/* Right: Role Filter + Searchable Select2 Account Picker */}
            <div className="flex flex-wrap items-center gap-2">
              {isPartner && (
                <div className="flex items-center gap-1 rounded-lg bg-sunken p-1">
                  <button
                    type="button"
                    onClick={() => setSelfAgentDefault(false)}
                    className={cn(
                      "cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium transition-all",
                      !selfAgentDefault
                        ? "bg-white text-slate-900 shadow-card"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    Individual Agent
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelfAgentDefault(true)}
                    className={cn(
                      "cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium transition-all",
                      selfAgentDefault
                        ? "bg-white text-slate-900 shadow-card"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    My Agent Default
                  </button>
                </div>
              )}
              {!isPartner && (
                <div className="flex items-center gap-1 rounded-lg bg-sunken p-1">
                  {ROLE_FILTERS.map((rf) => {
                    const active = roleF === rf.value;
                    return (
                      <button
                        key={rf.label}
                        type="button"
                        onClick={() => setRoleF(rf.value)}
                        className={cn(
                          "cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium transition-all",
                          active
                            ? "bg-white text-slate-900 shadow-card"
                            : "text-slate-500 hover:text-slate-800"
                        )}
                      >
                        {rf.label}
                      </button>
                    );
                  })}
                </div>
              )}

              <Select
                value={selectedId ? String(selectedId) : ""}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  if (id) setPickedId(id);
                }}
                aria-label="Select account"
                className="w-full sm:w-[270px]"
              >
                {usersList.length === 0 ? (
                  <option value="">No accounts found</option>
                ) : (
                  usersList.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} — {roleStyle(u.role).label}
                      {u.partner_name ? ` (${u.partner_name})` : ""}
                    </option>
                  ))
                )}
              </Select>

              {selectedUser && (
                <Link
                  href={profilePath(selectedUser)}
                  className="inline-flex h-9.5 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12.5px] font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  <Icon.Eye width={14} height={14} />
                  Profile
                </Link>
              )}
            </div>
          </div>

          {/* Partner Mode Switcher: Own Rates vs Partner's Agent Default Rates */}
          {selectedUser?.role === "partner" && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPartnerMode("own")}
                  className={cn(
                    "cursor-pointer rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-all",
                    partnerMode === "own"
                      ? "bg-brand-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                  )}
                >
                  {selectedUser.name}&apos;s Own Rates (Admin → Partner)
                </button>
                <button
                  type="button"
                  onClick={() => setPartnerMode("agent-default")}
                  className={cn(
                    "cursor-pointer rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-all",
                    partnerMode === "agent-default"
                      ? "bg-brand-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                  )}
                >
                  Agent Default Rates (Partner → Agents)
                </button>
              </div>
              <p className="text-[11.5px] text-slate-500">
                {partnerMode === "agent-default"
                  ? "Applies to all agents under this partner (unless overridden per agent). Commission cannot exceed partner's commission."
                  : "Rates & commission this partner receives from the gateway."}
              </p>
            </div>
          )}
        </Card>

        {/* Full-width MFS + Type Matrix */}
        {selectedUser || (isPartner && selfAgentDefault) ? (
          <MfsRateMatrix
            title={
              showPartnerAgentDefaults
                ? `${isPartner && selfAgentDefault ? user.name : selectedUser?.name} · Default rates for all agents`
                : `${selectedUser?.name} · Custom MFS + Type rates`
            }
            subtitle={
              showPartnerAgentDefaults
                ? "Default rates inherited by all agents under this partner. Agent commission cannot exceed the partner's own commission."
                : selectedUser?.role === "agent" && selectedUser?.partner_name
                ? `Overrides ${selectedUser.partner_name}'s agent default & role rates. Commission cannot exceed ${selectedUser.partner_name}'s commission.`
                : "Overrides role & default rates for this specific user."
            }
            rows={activeRows}
            partnerLimits={activeLimits}
            isLoading={showPartnerAgentDefaults ? loadingPartnerDefaults : loadingRates}
            canEdit={canEditSelected}
            onSave={handleSave}
            onReset={handleReset}
            scopeKey={
              showPartnerAgentDefaults
                ? `partner-agent-default-${activePartnerId}`
                : `user-${selectedUser?.id}`
            }
          />
        ) : (
          <Card>
            <EmptyState
              icon={<Icon.User width={20} height={20} />}
              title="Select an account"
              body="Pick an account from the dropdown above to view or edit their MFS + Type rates."
            />
          </Card>
        )}
      </div>
    </>
  );
}

export default function UserChargesPage() {
  return (
    <Suspense fallback={null}>
      <UserChargesContent />
    </Suspense>
  );
}
