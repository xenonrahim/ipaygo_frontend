"use client";

import { useState } from "react";
import { useAppDispatch } from "@/store/hooks";
import { useSetUserPasswordMutation } from "@/store/apiSlice";
import { pushToast } from "@/store/uiSlice";
import type { User } from "@/store/authSlice";
import { Modal } from "@/components/ui/Modal";
import { Button, Field, Input } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icons";

export function SetPasswordModal({
  user,
  onClose,
}: {
  user: User | null;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const [setUserPassword, { isLoading }] = useSetUserPasswordMutation();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const resetAndClose = () => {
    setPassword("");
    setConfirm("");
    setShow(false);
    setErr(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErr(null);
    if (password.length < 6) {
      setErr("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setErr("Passwords do not match.");
      return;
    }
    try {
      await setUserPassword({ id: user.id, password }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "Password updated",
          body: `Updated password for ${user.name}.`,
        })
      );
      resetAndClose();
    } catch (e: unknown) {
      const msg = (e as { data?: { error?: string } })?.data?.error ?? "Failed to update password.";
      setErr(msg);
    }
  };

  return (
    <Modal
      open={user !== null}
      onClose={isLoading ? () => {} : resetAndClose}
      maxWidth="max-w-md"
      title={
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-200/70">
            <Icon.Lock width={16} height={16} />
          </span>
          <span>Change user password</span>
        </div>
      }
      subtitle={user ? `${user.name} (${user.email})` : undefined}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {err && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700">
            {err}
          </div>
        )}
        <Field label="New password" hint="min 6 chars" required>
          <div className="relative">
            <Input
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter new password"
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-[11.5px] font-medium text-slate-500 hover:text-slate-700"
            >
              {show ? "Hide" : "Show"}
            </button>
          </div>
        </Field>
        <Field label="Confirm password" required>
          <Input
            type={show ? "text" : "password"}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Re-enter new password"
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={resetAndClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={isLoading}>
            Update password
          </Button>
        </div>
      </form>
    </Modal>
  );
}
