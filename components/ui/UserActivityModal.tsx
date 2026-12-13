"use client";

import { useState } from "react";
import Link from "next/link";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import {
  useApproveTransactionMutation,
  useRejectTransactionMutation,
  type BalanceTransaction,
} from "@/store/apiSlice";
import type { User } from "@/store/authSlice";
import { Modal } from "@/components/ui/Modal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Badge, Button, EmptyState } from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { Icon } from "@/components/ui/Icons";
import { cn, mfsTypeLabel, timeAgo } from "@/lib/cn";

export function UserActivityModal({
  target,
  status = "pending",
  transactions,
  onClose,
}: {
  target: User | null;
  status?: string;
  transactions: BalanceTransaction[];
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const { has } = usePermissions();
  const canApprove = has("transactions:approve");
  const [approve] = useApproveTransactionMutation();
  const [reject] = useRejectTransactionMutation();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmState, setConfirmState] = useState<{
    txn: BalanceTransaction;
    kind: "approve" | "reject";
  } | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const rows = target
    ? transactions.filter((t) => t.user_id === target.id && (status === "all" || t.status === status))
    : [];

  const handleAct = async (t: BalanceTransaction, kind: "approve" | "reject", reason?: string) => {
    setBusyId(t.id);
    try {
      const fn =
        kind === "approve"
          ? approve(t.id)
          : reject({ id: t.id, reason: reason?.trim() || undefined });
      const res = await fn.unwrap();
      dispatch(
        pushToast({
          tone: kind === "approve" ? "success" : "warning",
          title: `${kind === "approve" ? "Approved" : "Rejected"} · ${t.reference}`,
          body: `${t.user_name} · balance now ৳${res.user.balance.toLocaleString()}`,
        })
      );
      dispatch(
        notify({
          tone: kind === "approve" ? "success" : "warning",
          title: `${kind === "approve" ? "Approved" : "Rejected"} ${t.reference}`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Action failed", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setBusyId(null);
    }
  };

  const label = status === "failed" ? "rejected" : status === "all" ? "all" : status;

  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      maxWidth="max-w-2xl"
      title={target ? `${target.name} · ${status === "all" ? "Transactions" : `${label} requests`}` : ""}
      subtitle={target ? `${target.email} · Current balance: ৳${target.balance.toLocaleString()}` : undefined}
      footer={
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/transactions"
            onClick={onClose}
            className="text-[12.5px] font-medium text-brand-600 hover:underline"
          >
            Open full Transactions →
          </Link>
          <Button size="sm" variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      {rows.length === 0 ? (
        <EmptyState
          icon={<Icon.Receipt width={20} height={20} />}
          title={status === "all" ? "No transactions yet" : `No ${label} requests`}
          body="There are no matching transactions right now."
        />
      ) : (
        <ul className="divide-y divide-line-soft rounded-xl border border-line bg-white">
          {rows.map((t) => (
            <li key={t.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="tnum text-[13px] font-semibold text-slate-900">{t.reference}</span>
                  <Badge className="bg-slate-100 text-slate-700 ring-slate-600/15 capitalize">
                    {t.kind}
                  </Badge>
                  <span className="text-[11.5px] capitalize text-slate-500">
                    {t.method}
                    {t.mfs_type ? ` · ${mfsTypeLabel(t.mfs_type)}` : ""}
                    {t.mfs_number ? ` · ${t.mfs_number}` : ""}
                  </span>
                </div>
                <p className="mt-0.5 text-[11.5px] text-slate-500">
                  {timeAgo(t.created_at)}
                  {t.note ? ` · ${t.note}` : ""}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <span
                  className={cn(
                    "tnum text-[14px] font-semibold whitespace-nowrap",
                    t.type === "credit" ? "text-emerald-700" : "text-amber-700"
                  )}
                >
                  {t.type === "credit" ? "+" : "−"}
                  <Money amount={t.amount} />
                </span>

                {status === "pending" && canApprove && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="primary"
                      loading={busyId === t.id}
                      onClick={() => setConfirmState({ txn: t, kind: "approve" })}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      loading={busyId === t.id}
                      onClick={() => {
                        setRejectReason("");
                        setConfirmState({ txn: t, kind: "reject" });
                      }}
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmModal
        open={confirmState !== null}
        onClose={() => setConfirmState(null)}
        title={
          confirmState
            ? `${confirmState.kind === "approve" ? "Approve" : "Reject"} · ${confirmState.txn.reference}`
            : ""
        }
        description={
          confirmState
            ? confirmState.kind === "approve"
              ? `Approve ৳${confirmState.txn.amount.toLocaleString()} for ${confirmState.txn.user_name}?`
              : `Reject ৳${confirmState.txn.amount.toLocaleString()} for ${confirmState.txn.user_name}?`
            : ""
        }
        confirmLabel={confirmState?.kind === "approve" ? "Confirm approve" : "Confirm reject"}
        tone={confirmState?.kind === "approve" ? "primary" : "danger"}
        loading={confirmState !== null && busyId === confirmState.txn.id}
        noteField={
          confirmState?.kind === "reject"
            ? {
                label: "Rejection reason",
                placeholder: "e.g. Unmatched MFS reference",
                value: rejectReason,
                onChange: setRejectReason,
              }
            : undefined
        }
        onConfirm={async () => {
          if (!confirmState) return;
          const { txn, kind } = confirmState;
          setConfirmState(null);
          await handleAct(txn, kind, rejectReason);
        }}
      />
    </Modal>
  );
}
