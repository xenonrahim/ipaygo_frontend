"use client";

import { useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useDeleteRoleMFSChargeMutation,
  useGetRoleMFSChargesQuery,
  useUpsertRoleMFSChargeMutation,
  type ChargeRates,
  type MFSProvider,
  type MFSType,
} from "@/store/apiSlice";
import { ChargesTabs } from "@/components/ui/ChargesTabs";
import { MfsRateMatrix } from "@/components/ui/MfsRateMatrix";
import { MFS_PROVIDER_STYLE } from "@/components/ui/MfsAccountsCard";
import { Icon } from "@/components/ui/Icons";
import { PageHeader } from "@/components/ui/primitives";
import { cn, roleStyle } from "@/lib/cn";

const ROLES = ["merchant", "partner", "agent"] as const;

export default function RoleChargesPage() {
  const dispatch = useAppDispatch();
  const { user, has } = usePermissions();
  const canEdit = has("balance:manage", "roles:manage");

  const [selectedRole, setSelectedRole] = useState<string>("merchant");
  const { data, isLoading } = useGetRoleMFSChargesQuery(selectedRole);
  const [upsertRule] = useUpsertRoleMFSChargeMutation();
  const [deleteRule] = useDeleteRoleMFSChargeMutation();

  if (!user) return null;

  const rows = data?.charges ?? [];
  const rs = roleStyle(selectedRole);

  const handleSave = async (provider: MFSProvider, mfs_type: MFSType, rates: ChargeRates) => {
    try {
      await upsertRule({ role_name: selectedRole, provider, mfs_type, ...rates }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "Role rate saved",
          body: `${rs.label} · ${MFS_PROVIDER_STYLE[provider].label} ${mfs_type.toUpperCase()}`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Save failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  const handleReset = async (provider: MFSProvider, mfs_type: MFSType) => {
    try {
      await deleteRule({ role_name: selectedRole, provider, mfs_type }).unwrap();
      dispatch(
        pushToast({
          tone: "info",
          title: "Role rate cleared",
          body: `${rs.label} · ${MFS_PROVIDER_STYLE[provider].label} ${mfs_type.toUpperCase()}`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Clear failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  return (
    <>
      <PageHeader
        title="Role-based rates"
        description="Pick a role (Merchant, Partner, Agent) and configure its MFS + Type rates. New accounts inherit these on creation."
        icon={<Icon.Shield width={20} height={20} />}
      />

      <ChargesTabs />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        {ROLES.map((r) => {
          const s = roleStyle(r);
          const active = selectedRole === r;
          return (
            <button
              key={r}
              onClick={() => setSelectedRole(r)}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-[13.5px] font-medium transition-all",
                active
                  ? "border-brand-300 bg-brand-50 text-brand-900 shadow-card"
                  : "border-line bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              <span className={cn("h-2 w-2 rounded-full", s.dot)} />
              {s.label}
            </button>
          );
        })}
      </div>

      <MfsRateMatrix
        title={`${rs.label} · MFS + Type rates`}
        subtitle={`Default rates applied to ${rs.label.toLowerCase()} accounts when no user-specific override is set.`}
        rows={rows}
        isLoading={isLoading}
        canEdit={canEdit}
        onSave={handleSave}
        onReset={handleReset}
        scopeKey={selectedRole}
      />
    </>
  );
}
