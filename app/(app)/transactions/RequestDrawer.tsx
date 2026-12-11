"use client";

import { useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import {
  useGetUsersQuery,
  useRequestDepositMutation,
  useRequestWithdrawalMutation,
} from "@/store/apiSlice";
import { Drawer } from "@/components/ui/Drawer";
import { Button, Field, Input, Select } from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { Icon } from "@/components/ui/Icons";
import { cn, roleStyle } from "@/lib/cn";

const METHODS = ["bank", "mobile", "card", "manual"];

export function RequestDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const { user, has } = usePermissions();
  const canPickOther = has("transactions:approve", "balance:manage");

  const { data: usersData } = useGetUsersQuery(undefined, { skip: !open || !canPickOther });
  const accounts = usersData?.users ?? [];

  const [deposit, { isLoading: depositing }] = useRequestDepositMutation();
  const [withdraw, { isLoading: withdrawing }] = useRequestWithdrawalMutation();

  const [direction, setDirection] = useState<"deposit" | "withdraw">("deposit");
  const [accountId, setAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("bank");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDirection("deposit");
      setAccountId("");
      setAmount("");
      setMethod("bank");
      setNote("");
      setError(null);
    }
  }
  if (!user) return null;

  const targetId = canPickOther ? Number(accountId) : user.id;
  const target = canPickOther ? accounts.find((a) => a.id === targetId) : user;
  const amt = Number(amount);
  const busy = depositing || withdrawing;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (canPickOther && !targetId) {
      setError("Choose an account first.");
      return;
    }
    if (!amt || amt <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    const fn = direction === "deposit" ? deposit : withdraw;
    try {
      const res = await fn({ id: targetId, amount: amt, method, note: note.trim() }).unwrap();
      const label = direction === "deposit" ? "Deposit" : "Withdrawal";
      dispatch(
        pushToast({
          tone: "info",
          title: `${label} requested · ${res.transaction.reference}`,
          body: `৳${amt.toLocaleString()} · pending approval.`,
        })
      );
      dispatch(
        notify({
          tone: "info",
          title: `${label} pending`,
          body: `${res.transaction.reference} · ৳${amt.toLocaleString()} awaiting review.`,
        })
      );
      onClose();
    } catch (err: unknown) {
      const e = err as { data?: { error?: string }; status?: number };
      setError(
        e?.status === 422
          ? "This withdrawal exceeds the available balance and credit limit."
          : e?.data?.error ?? "Could not submit this request."
      );
    }
  };

  const available = target ? target.balance + target.credit_limit : 0;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="New request"
      subtitle="Request a deposit or withdrawal. It stays pending until an admin approves it."
    >
      <form onSubmit={submit} className="space-y-4">
        {/* Direction */}
        <div className="grid grid-cols-2 gap-2">
          {(["deposit", "withdraw"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDirection(d)}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-2 rounded-lg border py-2.5 text-[13px] font-medium transition-all",
                direction === d
                  ? d === "deposit"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700 shadow-ring"
                    : "border-amber-300 bg-amber-50 text-amber-700 shadow-ring"
                  : "border-line bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              <Icon.Plus width={15} height={15} className={d === "withdraw" ? "rotate-45" : ""} />
              {d === "deposit" ? "Deposit" : "Withdraw"}
            </button>
          ))}
        </div>

        {/* Account */}
        {canPickOther ? (
          <Field label="Account">
            <Select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">Select an account…</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} · {roleStyle(a.role).label} · ৳{a.balance.toLocaleString()}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <div className="rounded-lg border border-line bg-sunken/50 px-3 py-2.5 text-[12.5px] text-slate-600">
            Requesting for <span className="font-semibold text-slate-900">{user.name}</span> ·
            balance <Money amount={user.balance} />
          </div>
        )}

        {target && direction === "withdraw" && (
          <p className="text-[12px] text-slate-500">
            Available to withdraw: <span className="font-semibold text-emerald-700"><Money amount={available} /></span>
          </p>
        )}

        <Field label="Amount" hint="৳ BDT">
          <Input
            type="number"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="text-[15px] font-semibold"
          />
        </Field>

        <Field label="Method">
          <Select value={method} onChange={(e) => setMethod(e.target.value)}>
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {m[0].toUpperCase() + m.slice(1)}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Note" hint="optional">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reference, sender name…" />
        </Field>

        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5">
            <Icon.Alert width={16} height={16} className="mt-px shrink-0 text-rose-500" />
            <p className="text-[12.5px] leading-5 text-rose-700">{error}</p>
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          loading={busy}
          className={cn("w-full", direction === "withdraw" && "bg-amber-600 hover:bg-amber-700")}
        >
          {direction === "deposit" ? "Request deposit" : "Request withdrawal"}
        </Button>
      </form>
    </Drawer>
  );
}
