"use client";

import { useState } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useAddUserMFSMutation,
  useDeleteMFSMutation,
  useGetUserMFSQuery,
  useToggleMFSMutation,
  type MFSAccount,
  type MFSProvider,
  type MFSType,
} from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import { Menu } from "@/components/ui/Menu";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Drawer } from "@/components/ui/Drawer";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { cn, mfsTypeLabel } from "@/lib/cn";

export const MFS_PROVIDER_STYLE: Record<
  MFSProvider,
  { label: string; cls: string; dot: string }
> = {
  bkash: {
    label: "bKash",
    cls: "bg-rose-50 text-rose-700 ring-rose-600/15",
    dot: "bg-rose-500",
  },
  nagad: {
    label: "Nagad",
    cls: "bg-amber-50 text-amber-700 ring-amber-600/15",
    dot: "bg-amber-500",
  },
  rocket: {
    label: "Rocket",
    cls: "bg-violet-50 text-violet-700 ring-violet-600/15",
    dot: "bg-violet-500",
  },
};

export const MFS_TYPE_LABEL: Record<MFSType, string> = {
  personal: "Personal",
  merchant: "Merchant",
  agent: "Agent",
};

export function MfsAccountsCard({
  userId,
  canManage = true,
  title = "MFS cash points",
  subtitle = "Registered bKash, Nagad & Rocket numbers used to route deposits and withdrawals.",
}: {
  userId: number;
  canManage?: boolean;
  title?: string;
  subtitle?: string;
}) {
  const dispatch = useAppDispatch();
  const isAdmin = useAppSelector((s) => s.auth.user?.role === "admin");
  const { data, isLoading } = useGetUserMFSQuery(userId, { skip: !userId });
  const [addMFS, { isLoading: adding }] = useAddUserMFSMutation();
  const [toggleMFS] = useToggleMFSMutation();
  const [deleteMFS] = useDeleteMFSMutation();

  const [provider, setProvider] = useState<MFSProvider>("bkash");
  const [accountType, setAccountType] = useState<MFSType>("personal");
  const [number, setNumber] = useState("");
  const [label, setLabel] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mfsConfirm, setMfsConfirm] = useState<{
    acc: MFSAccount;
    action: "approved" | "rejected";
  } | null>(null);

  const accounts = data?.accounts ?? [];

  const normalizeNumber = (raw: string) => {
    let digits = raw.replace(/\D/g, "");
    if (digits.startsWith("880") && digits.length === 13) {
      digits = "0" + digits.slice(3);
    }
    return digits;
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const normalized = normalizeNumber(number);
    if (!normalized) {
      setError("Enter a mobile number.");
      return;
    }
    const valid =
      provider === "rocket"
        ? /^01[3-9]\d{8,9}$/.test(normalized)
        : /^01[3-9]\d{8}$/.test(normalized);
    if (!valid) {
      setError(
        provider === "rocket"
          ? "Enter a valid Rocket number (11–12 digits starting with 01)."
          : "Enter a valid 11-digit Bangladeshi mobile number (e.g. 017XXXXXXXX)."
      );
      return;
    }
    if (label.trim().length > 64) {
      setError("Label must be 64 characters or less.");
      return;
    }
    try {
      const res = await addMFS({
        userId,
        provider,
        account_type: accountType,
        number: normalized,
        label: label.trim(),
      }).unwrap();
      setNumber("");
      setLabel("");
      setAddOpen(false);
      const isPending = res.account?.status === "pending";
      dispatch(
        pushToast({
          tone: isPending ? "info" : "success",
          title: isPending ? "Submitted for admin approval" : "Cash point added",
          body: `${MFS_PROVIDER_STYLE[provider].label} · ${normalized}${isPending ? " (Pending)" : ""}`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      setError(e?.data?.error ?? "Could not add cash point.");
    }
  };

  const handleToggle = async (acc: MFSAccount) => {
    setBusyId(acc.id);
    try {
      await toggleMFS({ id: acc.id, is_active: !acc.is_active }).unwrap();
      dispatch(
        pushToast({
          tone: acc.is_active ? "warning" : "success",
          title: acc.is_active ? "Number paused" : "Number activated",
          body: acc.number,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(
        pushToast({
          tone: "danger",
          title: "Update failed",
          body: e?.data?.error ?? "Rejected.",
        })
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (acc: MFSAccount) => {
    setBusyId(acc.id);
    try {
      await deleteMFS(acc.id).unwrap();
      dispatch(
        pushToast({
          tone: "info",
          title: "Cash point removed",
          body: acc.number,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(
        pushToast({
          tone: "danger",
          title: "Remove failed",
          body: e?.data?.error ?? "Rejected.",
        })
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className="mb-6">
      <CardHeader
        title={title}
        subtitle={subtitle}
        action={
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-medium text-slate-400">
              {accounts.length} {accounts.length === 1 ? "number" : "numbers"}
            </span>
            {canManage && (
              <Button
                size="sm"
                variant="primary"
                icon={<Icon.Plus width={14} height={14} />}
                onClick={() => {
                  setError(null);
                  setAddOpen(true);
                }}
              >
                Add number
              </Button>
            )}
          </div>
        }
      />

      {isLoading ? (
        <div className="space-y-2.5 p-5">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-11 w-full" />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <EmptyState
          icon={<Icon.Card width={20} height={20} />}
          title="No MFS numbers registered"
          body="Add a bKash, Nagad, or Rocket number so merchants can route deposits and withdrawals through this account."
        />
      ) : (
        <ul className="divide-y divide-line-soft">
          {accounts.map((acc) => {
            const ps = MFS_PROVIDER_STYLE[acc.provider] ?? MFS_PROVIDER_STYLE.bkash;
            const busy = busyId === acc.id;
            return (
              <li
                key={acc.id}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70",
                  !acc.is_active && "opacity-65"
                )}
              >
                <div className="flex items-center gap-3">
                  <Badge className={ps.cls} dot={ps.dot}>
                    {ps.label}
                  </Badge>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase text-slate-600">
                    {mfsTypeLabel(acc.account_type)}
                  </span>
                  <div>
                    <p className="font-mono text-[13.5px] font-semibold text-slate-900">
                      {acc.number}
                    </p>
                    {acc.label && (
                      <p className="text-[12px] text-slate-500">{acc.label}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {(() => {
                    const st = acc.status ?? "approved";
                    if (st === "pending") {
                      return (
                        <Badge className="bg-amber-50 text-amber-700 ring-amber-600/20" dot="bg-amber-500">
                          Pending approval
                        </Badge>
                      );
                    }
                    if (st === "rejected") {
                      return (
                        <Badge className="bg-rose-50 text-rose-700 ring-rose-600/20" dot="bg-rose-500">
                          Rejected
                        </Badge>
                      );
                    }
                    return (
                      <Badge
                        className={
                          acc.is_active
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                            : "bg-slate-100 text-slate-600 ring-slate-500/15"
                        }
                        dot={acc.is_active ? "bg-emerald-500" : "bg-slate-400"}
                      >
                        {acc.is_active ? "Active" : "Paused"}
                      </Badge>
                    );
                  })()}
                  {canManage && (
                    <Menu
                      label={`Actions for ${acc.number}`}
                      items={[
                        ...((acc.status ?? "approved") === "pending"
                          ? isAdmin
                            ? [
                                {
                                  label: "Approve number",
                                  icon: <Icon.Check width={15} height={15} />,
                                  onClick: () => setMfsConfirm({ acc, action: "approved" }),
                                  disabled: busy,
                                },
                                {
                                  label: "Reject number",
                                  icon: <Icon.Alert width={15} height={15} />,
                                  tone: "danger" as const,
                                  onClick: () => setMfsConfirm({ acc, action: "rejected" }),
                                  disabled: busy,
                                },
                                "divider" as const,
                              ]
                            : []
                          : (acc.status ?? "approved") === "approved"
                          ? [
                              {
                                label: acc.is_active ? "Pause number" : "Activate number",
                                icon: <Icon.Power width={15} height={15} />,
                                onClick: () => handleToggle(acc),
                                disabled: busy,
                              },
                              "divider" as const,
                            ]
                          : []),
                        {
                          label: "Remove number",
                          icon: <Icon.Alert width={15} height={15} />,
                          tone: "danger",
                          onClick: () => handleDelete(acc),
                          disabled: busy,
                        },
                      ]}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmModal
        open={mfsConfirm !== null}
        onClose={() => setMfsConfirm(null)}
        title={mfsConfirm?.action === "approved" ? "Approve MFS number" : "Reject MFS number"}
        description={
          mfsConfirm
            ? mfsConfirm.action === "approved"
              ? `Approve ${mfsConfirm.acc.number} (${MFS_PROVIDER_STYLE[mfsConfirm.acc.provider]?.label ?? mfsConfirm.acc.provider}) and make it active for transactions?`
              : `Reject ${mfsConfirm.acc.number}? It will remain inactive and cannot be used for transactions.`
            : ""
        }
        confirmLabel={mfsConfirm?.action === "approved" ? "Confirm approve" : "Confirm reject"}
        tone={mfsConfirm?.action === "approved" ? "primary" : "danger"}
        loading={mfsConfirm !== null && busyId === mfsConfirm.acc.id}
        onConfirm={async () => {
          if (!mfsConfirm) return;
          const { acc, action } = mfsConfirm;
          setMfsConfirm(null);
          setBusyId(acc.id);
          try {
            await toggleMFS({ id: acc.id, is_active: action === "approved", status: action }).unwrap();
            dispatch(
              pushToast({
                tone: action === "approved" ? "success" : "warning",
                title: action === "approved" ? "Number approved" : "Number rejected",
                body: acc.number,
              })
            );
          } catch (err: unknown) {
            const e = err as { data?: { error?: string } };
            dispatch(pushToast({ tone: "danger", title: "Action failed", body: e?.data?.error ?? "Rejected." }));
          } finally {
            setBusyId(null);
          }
        }}
      />
      <Drawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add MFS cash point"
        subtitle={
          isAdmin
            ? "Register a bKash, Nagad, or Rocket number."
            : "Submitted numbers require admin approval before becoming active."
        }
      >
        <form onSubmit={handleAdd} className="space-y-4">
          <Field label="MFS Provider" required>
            <Select
              value={provider}
              onChange={(e) => setProvider(e.target.value as MFSProvider)}
            >
              <option value="bkash">bKash</option>
              <option value="nagad">Nagad</option>
              <option value="rocket">Rocket</option>
            </Select>
          </Field>

          <Field label="Channel Type" required>
            <Select
              value={accountType}
              onChange={(e) => setAccountType(e.target.value as MFSType)}
            >
              <option value="personal">Personal</option>
              <option value="merchant">Merchant</option>
              <option value="agent">Agent</option>
            </Select>
          </Field>

          <Field
            label="Mobile Number"
            hint={provider === "rocket" ? "11–12 digits" : "11 digits"}
            required
          >
            <Input
              required
              value={number}
              onChange={(e) => {
                setNumber(e.target.value);
                if (error) setError(null);
              }}
              placeholder="017XXXXXXXX"
              className="font-mono"
            />
          </Field>

          <Field label="Label" hint="optional">
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Counter 1"
              maxLength={64}
            />
          </Field>

          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-rose-600">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAddOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={adding}
              icon={<Icon.Plus width={15} height={15} />}
            >
              Add number
            </Button>
          </div>
        </form>
      </Drawer>
    </Card>
  );
}
