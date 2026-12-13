"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import { useInitiatePaymentMutation, type MFSType } from "@/store/apiSlice";
import { Drawer } from "@/components/ui/Drawer";
import { Button, Field, Input, Select } from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { Icon } from "@/components/ui/Icons";

const MFS_METHODS = [
  { value: "bkash", label: "bKash" },
  { value: "nagad", label: "Nagad" },
  { value: "rocket", label: "Rocket" },
] as const;

export function AddMoneyDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user } = usePermissions();
  const [initiatePayment, { isLoading }] = useInitiatePaymentMutation();

  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("bkash");
  const [mfsType, setMfsType] = useState<MFSType>("personal");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setAmount("");
      setMethod("bkash");
      setMfsType("personal");
      setNote("");
      setError(null);
    }
  }

  if (!user) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const amt = Number(amount);
    if (!amt || amt < 1) {
      setError("Enter a whole amount of at least ৳1.");
      return;
    }
    try {
      const redirectUrl =
        typeof window !== "undefined" ? `${window.location.origin}/transactions` : undefined;
      const res = await initiatePayment({
        amount: amt,
        method,
        mfs_type: mfsType,
        note: note.trim() || "Merchant Add Money",
        redirect_url: redirectUrl,
        success_url: redirectUrl,
      }).unwrap();
      dispatch(
        pushToast({
          tone: "info",
          title: "Gateway checkout created",
          body: `Redirecting to ${res.transaction.reference}…`,
        })
      );
      onClose();
      router.push(res.payment_path);
    } catch (err: unknown) {
      const er = err as { data?: { error?: string } };
      setError(er?.data?.error ?? "Could not start gateway checkout.");
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Add Money via Gateway"
      subtitle="Create a hosted gateway payment session and pay via bKash, Nagad, or Rocket to top up your balance."
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="rounded-lg border border-line bg-sunken/40 px-3 py-2.5 text-[12.5px] text-slate-600">
          Account: <span className="font-semibold text-slate-900">{user.name}</span> · Current
          balance{" "}
          <span className="font-semibold text-emerald-700">
            <Money amount={user.balance} />
          </span>
        </div>

        <Field label="Amount" hint="৳ BDT (whole number)" required>
          <Input
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={amount}
            onKeyDown={(e) => {
              if ([".", ",", "-", "+", "e", "E"].includes(e.key)) e.preventDefault();
            }}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
            placeholder="500"
            className="text-[15px] font-semibold"
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="MFS Method" required>
            <Select value={method} onChange={(e) => setMethod(e.target.value)}>
              {MFS_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Channel Type" required>
            <Select value={mfsType} onChange={(e) => setMfsType(e.target.value as MFSType)}>
              <option value="personal">Personal</option>
              <option value="merchant">Merchant</option>
              <option value="agent">Agent</option>
            </Select>
          </Field>
        </div>

        <Field label="Note" hint="optional">
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Wallet top-up"
          />
        </Field>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5"
          >
            <Icon.Alert width={16} height={16} className="mt-px shrink-0 text-rose-500" />
            <p className="text-[12.5px] leading-5 text-rose-700">{error}</p>
          </div>
        )}

        <Button type="submit" variant="primary" loading={isLoading} className="w-full">
          Continue to Gateway Checkout
        </Button>
      </form>
    </Drawer>
  );
}
