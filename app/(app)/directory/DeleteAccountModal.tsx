"use client";

import { useAppDispatch } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import { useDeleteUserMutation } from "@/store/apiSlice";
import type { User } from "@/store/authSlice";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

export function DeleteAccountModal({
  target,
  onClose,
  onDeleted,
}: {
  target: User | null;
  onClose: () => void;
  onDeleted?: (deletedUser: User) => void;
}) {
  const dispatch = useAppDispatch();
  const [deleteUser, { isLoading }] = useDeleteUserMutation();

  const handleConfirm = async () => {
    if (!target) return;
    const victim = target;
    try {
      await deleteUser(victim.id).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "Account deleted",
          body: `${victim.name} (${victim.email}) has been permanently removed.`,
        })
      );
      onClose();
      onDeleted?.(victim);
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(
        pushToast({
          tone: "danger",
          title: "Delete failed",
          body: e?.data?.error ?? "Could not delete this account.",
        })
      );
    }
  };

  return (
    <ConfirmModal
      open={target !== null}
      onClose={onClose}
      title="Delete account permanently"
      description={
        target
          ? `Permanently delete ${target.name} (${target.email})? This removes the account, MFS channels, transactions, and API keys and cannot be undone.`
          : ""
      }
      confirmLabel="Delete permanently"
      tone="danger"
      loading={isLoading}
      onConfirm={handleConfirm}
    />
  );
}
