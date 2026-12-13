"use client";

import { useEffect, useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import {
  useGetUsersQuery,
  useLazyLookupMFSQuery,
  useRequestDepositMutation,
  useRequestWithdrawalMutation,
  type MFSType,
} from "@/store/apiSlice";
import { Drawer } from "@/components/ui/Drawer";
import { Badge, Button, Field, Input, Select } from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { MFS_PROVIDER_STYLE } from "@/components/ui/MfsAccountsCard";
import { Icon } from "@/components/ui/Icons";
import { cn, mfsTypeLabel, roleStyle } from "@/lib/cn";

const METHODS = ["bkash", "nagad", "rocket", "bank", "manual"];

export function RequestDrawer({
  open,
  onClose,
  initialDirection = "deposit",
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
  const [triggerLookup, lookupState] = useLazyLookupMFSQuery();

  const [direction, setDirection] = useState<"deposit" | "withdraw">(initialDirection);
  const [accountId, setAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("bkash");
  const [mfsType, setMfsType] = useState<MFSType>("personal");
  const [mfsNumber, setMfsNumber] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDirection(initialDirection);
      setAccountId("");
      setAmount("");
      setMethod("bkash");
      setMfsType("personal");
      setMfsNumber("");
      setNote("");
      setError(null);
    }
  }

  useEffect(() => {
    const num = mfsNumber.trim();
    if (!open || num.length < 5) return;
    const t = setTimeout(() => {
      triggerLookup(num)
        .unwrap()
        .then((res) => {
          setMethod(res.provider);
          if (res.account_type) setMfsType(res.account_type);
        })
        .catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [mfsNumber, open, triggerLookup]);

  if (!user) return null;

  const targetId = canPickOther ? Number(accountId) : user.id;
  const target = canPickOther ? accounts.find((a) => a.id === targetId) : user;
  const amt = Number(amount);
  const busy = depositing || withdrawing;

  const submit = async (e: React.FormEvent, asDraft = false) => {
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
    if (direction === "withdraw" && ["bkash", "nagad", "rocket"].includes(method) && !mfsNumber.trim()) {
      setError("Enter the receiver MFS number for withdrawal.");
      return;
    }
    if (direction === "withdraw" && !asDraft && target && amt > target.balance + target.credit_limit) {
      setError(
        `Insufficient available balance (৳${(target.balance + target.credit_limit).toLocaleString()} available).`
      );
      return;
    }
    const fn = direction === "deposit" ? deposit : withdraw;
    try {
      const res = await fn({
        id: targetId,
        amount: amt,
        method,
        mfs_type: ["bkash", "nagad", "rocket"].includes(method) ? mfsType : undefined,
        note: note.trim(),
        mfs_number: mfsNumber.trim() || undefined,
        draft: asDraft || undefined,
      }).unwrap();
      const label = direction === "deposit" ? "Deposit" : "Withdrawal";
      dispatch(
        pushToast({
          tone: "info",
          title: asDraft
            ? `Saved as draft · ${res.transaction.reference}`
            : `${label} requested · ${res.transaction.reference}`,
          body: asDraft
            ? `Stored in Transactions → Drafts (no balance moved).`
            : `৳${amt.toLocaleString()} · pending approval.`,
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
      setError(e?.data?.error ?? "Could not submit this request.");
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
          <div className="grid grid-cols-3 gap-2 rounded-lg border border-line bg-sunken/40 p-2.5 text-[11.5px]">
            <div>
              <p className="text-slate-400">Balance</p>
              <p className="tnum font-semibold text-slate-900">
                <Money amount={target.balance} />
              </p>
            </div>
            <div>
              <p className="text-slate-400">Held</p>
              <p className="tnum font-semibold text-amber-700">
                <Money amount={target.held} />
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

        <Field
          label={direction === "withdraw" ? "Receiver MFS number" : "Agent / Partner MFS number"}
          hint={direction === "withdraw" ? "destination number" : "links cash point"}
          required={direction === "withdraw" && ["bkash", "nagad", "rocket"].includes(method)}
        >
          <Input
            value={mfsNumber}
            onChange={(e) => setMfsNumber(e.target.value)}
            placeholder="017XXXXXXXX (bKash / Nagad / Rocket)"
            className="font-mono"
          />
          {direction === "deposit" && mfsNumber.trim().length >= 5 && (
            <div className="mt-1.5">
              {lookupState.isFetching ? (
                <p className="text-[12px] text-slate-400">Looking up cash point…</p>
              ) : lookupState.isError ? (
                <p className="text-[12px] font-medium text-rose-600">
                  MFS number not registered or inactive.
                </p>
              ) : lookupState.data ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[12px]">
                  <div className="flex items-center gap-2">
                    <Badge
                      className={MFS_PROVIDER_STYLE[lookupState.data.provider].cls}
                      dot={MFS_PROVIDER_STYLE[lookupState.data.provider].dot}
                    >
                      {MFS_PROVIDER_STYLE[lookupState.data.provider].label}
                    </Badge>
                    <span className="rounded bg-white px-1.5 py-0.5 text-[10.5px] font-semibold uppercase text-slate-600 ring-1 ring-slate-200">
                      {mfsTypeLabel(lookupState.data.account_type)}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {lookupState.data.owner_name}
                    </span>
                    <span className="capitalize text-slate-500">
                      ({lookupState.data.owner_role})
                    </span>
                  </div>
                  <span className="text-[11.5px] font-medium text-emerald-700">
                    Mirror: {direction === "deposit" ? "−" : "+"}৳{(amt || 0).toLocaleString()}
                  </span>
                </div>
              ) : null}
            </div>
          )}
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Method / Operator" required>
            <Select value={method} onChange={(e) => setMethod(e.target.value)}>
              {METHODS.map((m) => (
                <option key={m} value={m}>
                  {m[0].toUpperCase() + m.slice(1)}
                </option>
              ))}
            </Select>
          </Field>
          {["bkash", "nagad", "rocket"].includes(method) && (
            <Field label="MFS Type" required>
              <Select value={mfsType} onChange={(e) => setMfsType(e.target.value as MFSType)}>
                <option value="personal">{direction === "withdraw" ? "Personal (Send Money)" : "Personal"}</option>
                {direction === "deposit" && <option value="merchant">Merchant</option>}
                <option value="agent">{direction === "withdraw" ? "Agent (Cash In)" : "Agent"}</option>
              </Select>
            </Field>
          )}
        </div>

        <Field label="Note" hint="optional">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reference, sender name…" />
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
            {direction === "deposit" ? "Request deposit" : "Request withdrawal"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            loading={busy}
            onClick={(e) => submit(e, true)}
            className="w-full"
          >
            Save as draft
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
