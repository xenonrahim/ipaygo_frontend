"use client";

import Link from "next/link";
import { useAppDispatch } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import type { User } from "@/store/authSlice";
import {
  useDeleteUserMFSChargeMutation,
  useGetUserMFSChargesQuery,
  useUpsertUserMFSChargeMutation,
  type ChargeRates,
  type MFSProvider,
  type MFSType,
} from "@/store/apiSlice";
import { Modal } from "@/components/ui/Modal";
import { MfsRateMatrix } from "@/components/ui/MfsRateMatrix";
import { MFS_PROVIDER_STYLE } from "@/components/ui/MfsAccountsCard";
import { Avatar, Badge, Button } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icons";
import { roleStyle } from "@/lib/cn";

export function UserRatesModal({
  target,
  onClose,
  canEdit,
}: {
  target: User | null;
  onClose: () => void;
  canEdit: boolean;
}) {
  const dispatch = useAppDispatch();

  const { data: userRatesData, isFetching: loadingRates } = useGetUserMFSChargesQuery(
    target?.id ?? 0,
    { skip: !target }
  );
  const [upsertUserMFS] = useUpsertUserMFSChargeMutation();
  const [deleteUserMFS] = useDeleteUserMFSChargeMutation();

  const handleSave = async (provider: MFSProvider, mfs_type: MFSType, rates: ChargeRates) => {
    if (!target) return;
    try {
      await upsertUserMFS({ id: target.id, provider, mfs_type, ...rates }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "User rate saved",
          body: `${target.name} · ${MFS_PROVIDER_STYLE[provider].label} ${mfs_type.toUpperCase()}`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(
        pushToast({
          tone: "danger",
          title: "Save failed",
          body: e?.data?.error ?? "Rejected.",
        })
      );
    }
  };

  const handleReset = async (provider: MFSProvider, mfs_type: MFSType) => {
    if (!target) return;
    try {
      await deleteUserMFS({ id: target.id, provider, mfs_type }).unwrap();
      dispatch(
        pushToast({
          tone: "info",
          title: "Override cleared",
          body: `${target.name} · ${MFS_PROVIDER_STYLE[provider].label} ${mfs_type.toUpperCase()}`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(
        pushToast({
          tone: "danger",
          title: "Clear failed",
          body: e?.data?.error ?? "Rejected.",
        })
      );
    }
  };

  const rs = target ? roleStyle(target.role) : null;
  const customCount = userRatesData?.charges?.length ?? 0;

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      maxWidth="max-w-4xl"
      title={
        target ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <span>MFS &amp; Charge Rates</span>
            <span className="text-slate-300">·</span>
            <span className="text-brand-700">{target.name}</span>
          </div>
        ) : (
          "MFS & Charge Rates"
        )
      }
      subtitle="View or customize user-specific MFS + Type rates. Overrides role & default rates."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={target ? `/charges/users?userId=${target.id}` : "/charges/users"}
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-brand-600 hover:text-brand-700"
          >
            <Icon.Chart width={14} height={14} />
            Open in Charges &amp; Rates page
          </Link>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      {target && rs && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3 shadow-card">
            <div className="flex items-center gap-3">
              <Avatar name={target.name} size="md" color={rs.avatar} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[14.5px] font-semibold text-slate-900">
                    {target.name}
                  </p>
                  <Badge className={rs.badge} dot={rs.dot}>
                    {rs.label}
                  </Badge>
                </div>
                <p className="truncate text-[12.5px] text-slate-500">
                  {target.email}
                  {target.partner_name ? ` · Partner: ${target.partner_name}` : ""}
                </p>
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 px-3 py-1.5 text-right ring-1 ring-inset ring-slate-200/70">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Active overrides
              </p>
              <p className="text-[13.5px] font-semibold tabular-nums text-slate-800">
                {customCount} / 9 rules
              </p>
            </div>
          </div>

          <MfsRateMatrix
            title="Custom MFS + Type rates"
            subtitle={
              target.role === "agent" && target.partner_name
                ? `Overrides ${target.partner_name}'s agent default & role rates. Commission cannot exceed ${target.partner_name}'s commission.`
                : "Changes apply immediately to this account's deposits and withdrawals."
            }
            rows={userRatesData?.charges ?? []}
            partnerLimits={userRatesData?.partner_limits}
            isLoading={loadingRates}
            canEdit={canEdit}
            onSave={handleSave}
            onReset={handleReset}
            scopeKey={`modal-user-${target.id}`}
          />
        </div>
      )}
    </Modal>
  );
}
