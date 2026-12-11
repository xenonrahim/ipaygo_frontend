"use client";

import { useState } from "react";
import { useAppDispatch } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import {
  useAdjustBalanceMutation,
  useSetCreditLimitMutation,
  useGetUserTransactionsQuery,
} from "@/store/apiSlice";
import type { User } from "@/store/authSlice";
import { Drawer } from "@/components/ui/Drawer";
import { Button, Field, Input } from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { Icon } from "@/components/ui/Icons";
import { cn, roleStyle, timeAgo } from "@/lib/cn";

export function MoneyDrawer({
  open,
  onClose,
  account,
  initialDirection = "add",
}: {
  open: boolean;
  onClose: () => void;
  account: User | null;
  initialDirection?: "add" | "withdraw";
}) {
  const dispatch = useAppDispatch();
  const [adjust, { isLoading: adjusting }] = useAdjustBalanceMutation();
  const [setLimit, { isLoading: savingLimit }] = useSetCreditLimitMutation();

  const { data: ledger } = useGetUserTransactionsQuery(account?.id ?? 0, {
    skip: !account || !open,
  });

  const [direction, setDirection] = useState<"add" | "withdraw">(initialDirection);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [limit, setLimitInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Reset fields each time the drawer opens for a (possibly new) account.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDirection(initialDirection);
      setAmount("");
      setNote("");
      setLimitInput(account ? String(account.credit_limit) : "");
      setError(null);
    }
  }
  if (!account) return null;

  const rs = roleStyle(account.role);
  const available = account.balance + account.credit_limit;
  const amt = Number(amount);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!amt || amt <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    try {
      const res = await adjust({
        id: account.id,
        direction,
        amount: amt,
        note: note.trim(),
      }).unwrap();
      dispatch(
        pushToast({
          tone: direction === "add" ? "success" : "warning",
          title:
            direction === "add"
              ? `Added ৳${amt.toLocaleString()} to ${account.name}`
              : `Withdrew ৳${amt.toLocaleString()} from ${account.name}`,
          body: `New balance: ৳${res.user.balance.toLocaleString()}`,
        })
      );
      dispatch(
        notify({
          tone: direction === "add" ? "success" : "warning",
          title: `${direction === "add" ? "Credited" : "Debited"} ${account.name}`,
          body: `৳${amt.toLocaleString()} · balance now ৳${res.user.balance.toLocaleString()}`,
        })
      );
      setAmount("");
      setNote("");
    } catch (err: unknown) {
      const e = err as { data?: { error?: string }; status?: number };
      setError(
        e?.status === 422
          ? "This withdrawal exceeds the available balance and credit limit."
          : e?.data?.error ?? "Could not complete this transaction."
      );
    }
  };

  const saveLimit = async () => {
    const l = Number(limit);
    if (Number.isNaN(l) || l < 0) {
      setError("Credit limit must be zero or more.");
      return;
    }
    try {
      await setLimit({ id: account.id, credit_limit: l }).unwrap();
      dispatch(pushToast({ tone: "info", title: `Credit limit set to ৳${l.toLocaleString()}` }));
    } catch {
      dispatch(pushToast({ tone: "danger", title: "Could not update credit limit" }));
    }
  };

  const txns = ledger?.transactions ?? [];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`Balance · ${account.name}`}
      subtitle="Add or withdraw funds and set the overdue (credit) limit."
    >
      {/* Balance summary */}
      <div className="rounded-xl border border-line bg-sunken/50 p-4">
        <div className="flex items-center gap-3">
          <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl text-[13px] font-semibold text-white", rs.avatar)}>
            {account.role[0].toUpperCase()}
          </span>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Current balance</p>
            <p className={cn("text-[22px] font-bold tracking-[-0.02em]", account.balance < 0 ? "text-rose-600" : "text-slate-900")}>
              <Money amount={account.balance} />
            </p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-3 border-t border-line pt-3 text-[12.5px]">
          <div>
            <p className="text-slate-400">Reserved (held)</p>
            <p className="font-medium text-slate-900"><Money amount={account.held} /></p>
          </div>
          <div>
            <p className="text-slate-400">Credit limit</p>
            <p className="font-medium text-slate-900"><Money amount={account.credit_limit} /></p>
          </div>
          <div>
            <p className="text-slate-400">Available</p>
            <p className="font-medium text-emerald-700"><Money amount={available} /></p>
          </div>
        </div>
      </div>

      {/* Add / Withdraw */}
      <form onSubmit={submit} className="mt-5 space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {(["add", "withdraw"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDirection(d)}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-2 rounded-lg border py-2.5 text-[13px] font-medium transition-all",
                direction === d
                  ? d === "add"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700 shadow-ring"
                    : "border-amber-300 bg-amber-50 text-amber-700 shadow-ring"
                  : "border-line bg-white text-slate-600 hover:bg-slate-50"
              )}
            >
              <Icon.Plus width={15} height={15} className={d === "withdraw" ? "rotate-45" : ""} />
              {d === "add" ? "Add money" : "Withdraw"}
            </button>
          ))}
        </div>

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

        <Field label="Note" hint="optional">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Settlement, top-up…" />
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
          loading={adjusting}
          className={cn("w-full", direction === "withdraw" && "bg-amber-600 hover:bg-amber-700")}
        >
          {direction === "add" ? "Add money" : "Withdraw money"}
        </Button>
      </form>

      {/* Credit limit */}
      <div className="mt-6 rounded-xl border border-line p-4">
        <p className="text-[13px] font-semibold text-slate-900">Overdue (credit) limit</p>
        <p className="mt-0.5 text-[12px] text-slate-500">
          How far the balance may go negative. Withdrawals beyond this are rejected.
        </p>
        <div className="mt-3 flex items-end gap-2">
          <div className="flex-1">
            <Input type="number" min="0" step="0.01" value={limit} onChange={(e) => setLimitInput(e.target.value)} />
          </div>
          <Button variant="secondary" loading={savingLimit} onClick={saveLimit}>
            Save limit
          </Button>
        </div>
      </div>

      {/* Recent ledger */}
      <div className="mt-6">
        <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-slate-500">
          Recent activity
        </p>
        {txns.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[12.5px] text-slate-400">
            No transactions yet.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {txns.slice(0, 6).map((t) => (
              <li key={t.id} className="flex items-center gap-3 rounded-lg border border-line-soft px-3 py-2">
                <span className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
                  t.type === "credit" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                )}>
                  <Icon.Plus width={13} height={13} className={t.type === "debit" ? "rotate-45" : ""} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-medium text-slate-900">
                    {t.type === "credit" ? "+" : "−"}<Money amount={t.amount} />
                  </p>
                  <p className="truncate text-[11px] text-slate-400">
                    {t.reference} · {t.status !== "completed" ? t.status + " · " : ""}{timeAgo(t.created_at)}
                  </p>
                </div>
                <span className="text-[11.5px] text-slate-500">
                  <Money amount={t.balance_after} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Drawer>
  );
}
