"use client";

import { useState } from "react";
import { useAppDispatch } from "@/store/hooks";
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
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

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
  p2p: "P2P (Personal)",
  p2c: "P2C (Merchant)",
  p2a: "P2A (Agent)",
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
  const { data, isLoading } = useGetUserMFSQuery(userId, { skip: !userId });
  const [addMFS, { isLoading: adding }] = useAddUserMFSMutation();
  const [toggleMFS] = useToggleMFSMutation();
  const [deleteMFS] = useDeleteMFSMutation();

  const [provider, setProvider] = useState<MFSProvider>("bkash");
  const [accountType, setAccountType] = useState<MFSType>("p2p");
  const [number, setNumber] = useState("");
  const [label, setLabel] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const accounts = data?.accounts ?? [];

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = number.trim();
    if (!trimmed) {
      setError("Enter a mobile number.");
      return;
    }
    try {
      await addMFS({ userId, provider, account_type: accountType, number: trimmed, label: label.trim() }).unwrap();
      setNumber("");
      setLabel("");
      dispatch(
        pushToast({
          tone: "success",
          title: "Cash point added",
          body: `${MFS_PROVIDER_STYLE[provider].label} · ${trimmed}`,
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
      <CardHeader title={title} subtitle={subtitle} />

      {canManage && (
        <form
          onSubmit={handleAdd}
          className="border-b border-line-soft bg-sunken/30 px-5 py-4"
        >
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <Select
              value={provider}
              onChange={(e) => setProvider(e.target.value as MFSProvider)}
              className="sm:w-[120px]"
            >
              <option value="bkash">bKash</option>
              <option value="nagad">Nagad</option>
              <option value="rocket">Rocket</option>
            </Select>
            <Select
              value={accountType}
              onChange={(e) => setAccountType(e.target.value as MFSType)}
              className="sm:w-[145px]"
            >
              <option value="p2p">P2P (Personal)</option>
              <option value="p2c">P2C (Merchant)</option>
              <option value="p2a">P2A (Agent)</option>
            </Select>
            <Input
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="017XXXXXXXX"
              className="font-mono sm:w-[180px]"
            />
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Label (optional, e.g. Counter 1)"
              className="flex-1"
            />
            <Button
              type="submit"
              variant="primary"
              loading={adding}
              icon={<Icon.Plus width={15} height={15} />}
            >
              Add number
            </Button>
          </div>
          {error && (
            <p className="mt-2 text-[12px] font-medium text-rose-600">{error}</p>
          )}
        </form>
      )}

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
                    {acc.account_type || "p2p"}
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
                  {canManage && (
                    <Menu
                      label={`Actions for ${acc.number}`}
                      items={[
                        {
                          label: acc.is_active ? "Pause number" : "Activate number",
                          icon: <Icon.Power width={15} height={15} />,
                          onClick: () => handleToggle(acc),
                          disabled: busy,
                        },
                        "divider",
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
    </Card>
  );
}
