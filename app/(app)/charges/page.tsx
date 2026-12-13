"use client";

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

export default function ChargesPage() {
  const dispatch = useAppDispatch();
  const { user, has } = usePermissions();
  const canEdit = has("balance:manage", "roles:manage");

  const { data, isLoading } = useGetRoleMFSChargesQuery("default");
  const [upsertRule] = useUpsertRoleMFSChargeMutation();
  const [deleteRule] = useDeleteRoleMFSChargeMutation();

  if (!user) return null;

  const rows = data?.charges ?? [];

  const handleSave = async (provider: MFSProvider, mfs_type: MFSType, rates: ChargeRates) => {
    try {
      await upsertRule({ role_name: "default", provider, mfs_type, ...rates }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "Default rate saved",
          body: `${MFS_PROVIDER_STYLE[provider].label} ${mfs_type.toUpperCase()} updated.`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Save failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  const handleReset = async (provider: MFSProvider, mfs_type: MFSType) => {
    try {
      await deleteRule({ role_name: "default", provider, mfs_type }).unwrap();
      dispatch(
        pushToast({
          tone: "info",
          title: "Default rate cleared",
          body: `${MFS_PROVIDER_STYLE[provider].label} ${mfs_type.toUpperCase()} reset to 0%.`,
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
        title="Charges & rates"
        description="Default MFS operator & type (Personal / Merchant / Agent) rates. Switch tabs to customize by role or individual user."
        icon={<Icon.Chart width={20} height={20} />}
      />

      <ChargesTabs />

      <MfsRateMatrix
        title="Default MFS + Type rates"
        subtitle="Global fallback rates applied when no user-specific or role-specific rule is configured."
        rows={rows}
        isLoading={isLoading}
        canEdit={canEdit}
        onSave={handleSave}
        onReset={handleReset}
        scopeKey="default"
      />
    </>
  );
}
