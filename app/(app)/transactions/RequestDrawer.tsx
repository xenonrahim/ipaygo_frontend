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

export function RequestDrawer({
  open,
  onClose,
  initialDirection = "withdraw",
}: {
  open: boolean;
  onClose: () => void;
  initialDirection?: "deposit" | "withdraw";
}) {
  const dispatch = useAppDispatch();
  const { user, has } = usePermissions();
  const canPickOther = has("transactions:approve", "balance:manage");

  const { data: usersData } = useGetUsersQuery(undefined, { skip: !open || !canPickOther });
  const accounts = usersData?.users ?? [];

  const [deposit, { isLoading: depositing }] = useRequestDepositMutation();
  const [withdraw, { isLoading: withdrawing }] = useRequestWithdrawalMutation();

  const [direction, setDirection] = useState<"deposit" | "withdraw">(initialDirection);
  const [accountId, setAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    targetId: number;
    targetName: string;
    direction: "deposit" | "withdraw";
    amount: number;
    note: string;
    asDraft: boolean;
  } | null>(null);
  const [createdTxn, setCreatedTxn] = useState<{
    reference: string;
    amount: number;
    typeLabel: string;
    asDraft: boolean;
  } | null>(null);

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDirection(initialDirection);
      setAccountId("");
      setAmount("");
      setNote("");
      setError(null);
      setPendingConfirm(null);
      setCreatedTxn(null);
    }
  }

  if (!user) return null;

  const targetId = canPickOther ? Number(accountId) : user.id;
  const target = canPickOther ? accounts.find((a) => a.id === targetId) : user;
  const amt = Number(amount);
  const busy = depositing || withdrawing;

  const review = (e: React.FormEvent, asDraft = false) => {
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
    if (direction === "withdraw" && !asDraft && target && amt > target.balance + target.credit_limit) {
      setError(
        `Insufficient available balance (৳${(target.balance + target.credit_limit).toLocaleString()} available).`
      );
      return;
    }
    setPendingConfirm({
      targetId,
      targetName: target?.name ?? user.name,
      direction,
      amount: amt,
      note: note.trim(),
      asDraft,
    });
  };

  const confirmAndCreate = async () => {
    if (!pendingConfirm) return;
    setError(null);
    const { targetId: tid, direction: dir, amount: confirmedAmt, note: confirmedNote, asDraft } = pendingConfirm;
    const fn = dir === "deposit" ? deposit : withdraw;
    const settlementType = dir === "deposit" ? "Settlement Deposit" : "Settlement Withdraw";
    const fullNote = confirmedNote ? `${settlementType} — ${confirmedNote}` : settlementType;
    try {
      const res = await fn({
        id: tid,
        amount: confirmedAmt,
        method: "manual",
        note: fullNote,
        draft: asDraft || undefined,
      }).unwrap();
      dispatch(
        pushToast({
          tone: "info",
          title: asDraft
            ? `Saved as draft · ${res.transaction.reference}`
            : `${settlementType} requested · ${res.transaction.reference}`,
          body: asDraft
            ? `Stored in Transactions → Drafts (no balance moved).`
            : `৳${confirmedAmt.toLocaleString()} · pending approval.`,
        })
      );
      dispatch(
        notify({
          tone: "info",
          title: `${settlementType} pending`,
          body: `${res.transaction.reference} · ৳${confirmedAmt.toLocaleString()} awaiting review.`,
        })
      );
      setPendingConfirm(null);
      setCreatedTxn({
        reference: res.transaction.reference,
        amount: confirmedAmt,
        typeLabel: settlementType,
        asDraft,
      });
    } catch (err: unknown) {
      const e = err as { data?: { error?: string }; status?: number };
      setError(e?.data?.error ?? "Could not submit this request.");
    }
  };

  const available = target ? target.balance + target.credit_limit : 0;

  const drawerTitle = createdTxn
    ? "Settlement submitted"
    : pendingConfirm
      ? "Confirm settlement"
      : "Settlement";
  const drawerSubtitle = createdTxn
    ? "Your settlement request has been recorded."
    : pendingConfirm
      ? "Review the details below. The transaction will be created only after you confirm."
      : "Submit a settlement deposit or withdrawal request (no gateway connection). Stays pending until an admin approves it.";

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={drawerTitle}
      subtitle={drawerSubtitle}
    >
      {createdTxn ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-center">
            <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Icon.Check width={22} height={22} />
            </div>
            <p className="text-[15px] font-semibold text-slate-900">
              {createdTxn.asDraft ? "Saved as Draft" : "Settlement Request Submitted"}
            </p>
            <p className="mt-1 text-[12.5px] text-slate-600">
              {createdTxn.asDraft
                ? "You can submit it later from Transactions → Drafts."
                : "Pending admin approval. Balance will update once approved."}
            </p>
          </div>

          <div className="divide-y divide-line-soft rounded-xl border border-line bg-white text-[13px]">
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-slate-500">Reference</span>
              <span className="font-mono font-semibold text-slate-900">{createdTxn.reference}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-slate-500">Type</span>
              <span className="font-medium text-slate-900">{createdTxn.typeLabel}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-slate-500">Amount</span>
              <span className="tnum font-mono font-semibold text-slate-900">
                ৳{createdTxn.amount.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-slate-500">Status</span>
              <span className="font-semibold text-amber-700">
                {createdTxn.asDraft ? "Draft" : "Pending Approval"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setCreatedTxn(null);
                setPendingConfirm(null);
                setAmount("");
                setNote("");
                setError(null);
              }}
              className="w-full"
            >
              New request
            </Button>
            <Button type="button" variant="primary" onClick={onClose} className="w-full">
              Done
            </Button>
          </div>
        </div>
      ) : pendingConfirm ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-[12.5px] text-amber-900">
            Please verify the settlement details below before creating the transaction.
          </div>

          <div className="divide-y divide-line-soft rounded-xl border border-line bg-white text-[13px]">
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-slate-500">Account</span>
              <span className="font-medium text-slate-900">{pendingConfirm.targetName}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-slate-500">Type</span>
              <span className="font-medium text-slate-900">
                {pendingConfirm.direction === "deposit" ? "Settlement Deposit" : "Settlement Withdraw"}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-slate-500">Amount</span>
              <span className="tnum font-mono font-semibold text-slate-900">
                ৳{pendingConfirm.amount.toLocaleString()}
              </span>
            </div>
            {pendingConfirm.note && (
              <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                <span className="shrink-0 text-slate-500">Note</span>
                <span className="truncate text-right text-slate-700">{pendingConfirm.note}</span>
              </div>
            )}
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-slate-500">Action</span>
              <span className="font-semibold text-slate-900">
                {pendingConfirm.asDraft ? "Save as Draft" : "Submit for Approval"}
              </span>
            </div>
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5">
              <Icon.Alert width={16} height={16} className="mt-px shrink-0 text-rose-500" />
              <p className="text-[12.5px] leading-5 text-rose-700">{error}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setPendingConfirm(null);
                setError(null);
              }}
              className="w-full"
            >
              Back
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={busy}
              onClick={confirmAndCreate}
              className={cn("w-full", pendingConfirm.direction === "withdraw" && "bg-amber-600 hover:bg-amber-700")}
            >
              {pendingConfirm.asDraft ? "Confirm & Save Draft" : "Confirm & Create"}
            </Button>
          </div>
        </div>
      ) : (
      <form onSubmit={(e) => review(e, false)} className="space-y-4">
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
          <Field label="Account" required>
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

        {target && (
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-line bg-sunken/40 p-2.5 text-[11.5px]">
            <div>
              <p className="text-slate-400">Balance</p>
              <p className="tnum font-semibold text-slate-900">
                <Money amount={target.balance} />
              </p>
            </div>
            <div>
              <p className="text-slate-400">Available</p>
              <p className="tnum font-semibold text-emerald-700">
                <Money amount={available} />
              </p>
            </div>
          </div>
        )}

        <Field label="Amount" hint="৳ BDT" required>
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
            placeholder="0"
            className="text-[15px] font-semibold"
          />
        </Field>

        <Field label="Note" hint="optional">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reference, payout details, or note…" />
        </Field>

        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5">
            <Icon.Alert width={16} height={16} className="mt-px shrink-0 text-rose-500" />
            <p className="text-[12.5px] leading-5 text-rose-700">{error}</p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button
            type="submit"
            variant="primary"
            loading={busy}
            className={cn("w-full", direction === "withdraw" && "bg-amber-600 hover:bg-amber-700")}
          >
            {direction === "deposit" ? "Settlement Deposit" : "Settlement Withdraw"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            loading={busy}
            onClick={(e) => review(e, true)}
            className="w-full"
          >
            Save as draft
          </Button>
        </div>
      </form>
      )}
    </Drawer>
  );
}
