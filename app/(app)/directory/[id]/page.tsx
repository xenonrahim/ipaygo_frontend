"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import { startImpersonation } from "@/store/authSlice";
import {
  useGetUserQuery,
  useGetUserTransactionsQuery,
  useImpersonateMutation,
  useUpdateUserStatusMutation,
} from "@/store/apiSlice";
import { MoneyDrawer } from "../MoneyDrawer";
import { EditAccountDrawer } from "../EditAccountDrawer";
import { Icon } from "@/components/ui/Icons";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  Skeleton,
  StatCard,
} from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { MfsAccountsCard } from "@/components/ui/MfsAccountsCard";
import { UserChargesCard } from "@/components/ui/UserChargesCard";
import { cn, formatDate, roleStyle, timeAgo } from "@/lib/cn";

const KIND_LABEL: Record<string, string> = {
  deposit: "Deposit",
  withdrawal: "Withdrawal",
  adjustment: "Adjustment",
  transfer: "Transfer",
  reversal: "Reversal",
};

const STATUS_CLS: Record<string, string> = {
  draft: "bg-slate-50 text-slate-600 ring-slate-400/20",
  cancelled: "bg-slate-100 text-slate-500 ring-slate-500/15",
  pending: "bg-amber-50 text-amber-700 ring-amber-600/15",
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  failed: "bg-rose-50 text-rose-700 ring-rose-600/15",
  reversed: "bg-slate-100 text-slate-600 ring-slate-500/15",
};

export default function ProfilePage() {
  const params = useParams();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const id = Number(params?.id);

  const { user: me, has } = usePermissions();
  const canManageBalance = useAppSelector((st) => st.auth.permissions.includes("balance:manage"));
  const canUpdate = has("users:update", "agents:manage");
  const isAdmin = me?.role === "admin";

  const { data, isLoading, isError } = useGetUserQuery(id, { skip: !id });
  const { data: ledger } = useGetUserTransactionsQuery(id, { skip: !id });
  const [impersonate, { isLoading: imping }] = useImpersonateMutation();
  const [updateStatus, { isLoading: toggling }] = useUpdateUserStatusMutation();

  const [moneyOpen, setMoneyOpen] = useState(false);
  const [moneyDir, setMoneyDir] = useState<"add" | "withdraw">("add");
  const [editOpen, setEditOpen] = useState(false);

  const account = data?.user;
  const txns = ledger?.transactions ?? [];

  if (!me) return null;

  if (isLoading) {
    return (
      <>
        <PageHeader title="Account" />
        <Card className="p-6"><Skeleton className="h-20 w-full" /></Card>
      </>
    );
  }

  if (isError || !account) {
    return (
      <>
        <PageHeader title="Account" />
        <Card>
          <EmptyState
            icon={<Icon.User width={20} height={20} />}
            title="Account not found"
            body="This account may have been removed or you do not have access."
            action={<Button variant="secondary" onClick={() => router.push("/directory")}>Back to directory</Button>}
          />
        </Card>
      </>
    );
  }

  const s = roleStyle(account.role);
  const isSelf = account.id === me.id;
  const available = account.balance + account.credit_limit;

  const openMoney = (dir: "add" | "withdraw") => {
    setMoneyDir(dir);
    setMoneyOpen(true);
  };

  const loginAs = async () => {
    try {
      const session = await impersonate(account.id).unwrap();
      dispatch(startImpersonation(session));
      dispatch(pushToast({ tone: "info", title: `Signed in as ${account.name}` }));
      router.push("/overview");
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Could not sign in", body: e?.data?.error ?? "Rejected." }));
    }
  };

  const toggleStatus = async () => {
    const next = !account.is_active;
    try {
      await updateStatus({ id: account.id, is_active: next }).unwrap();
      dispatch(pushToast({ tone: next ? "success" : "warning", title: next ? "Account enabled" : "Account blocked" }));
      dispatch(notify({ tone: next ? "success" : "warning", title: next ? `${account.name} enabled` : `${account.name} blocked` }));
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Update failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  return (
    <>
      <PageHeader
        title={account.name}
        description={`${s.label} account · joined ${formatDate(account.created_at)}`}
        icon={<Icon.User width={20} height={20} />}
        back={{ label: "Directory", onClick: () => router.push("/directory") }}
      />

      {/* Identity + actions */}
      <Card className="mb-6">
        <div className="flex flex-col gap-5 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name={account.name} size="lg" color={s.avatar} />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-slate-900">{account.name}</h2>
                <Badge className={s.badge} dot={s.dot}>{s.label}</Badge>
                {isSelf && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-500">You</span>}
              </div>
              <p className="mt-0.5 text-[13px] text-slate-500">{account.email} · #{account.id}</p>
              <span className={cn("mt-1 inline-flex items-center gap-1.5 text-[12.5px] font-medium", account.is_active ? "text-emerald-700" : "text-rose-600")}>
                <span className={cn("h-1.5 w-1.5 rounded-full", account.is_active ? "bg-emerald-500" : "bg-rose-500")} />
                {account.is_active ? "Active" : "Blocked"}
                {account.partner_name && <span className="ml-2 text-slate-400">· under {account.partner_name}</span>}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManageBalance && (
              <>
                <Button variant="primary" icon={<Icon.Plus width={15} height={15} />} onClick={() => openMoney("add")}>Add money</Button>
                <Button variant="secondary" icon={<Icon.ArrowDown width={15} height={15} />} onClick={() => openMoney("withdraw")}>Withdraw</Button>
              </>
            )}
            {canUpdate && (
              <Button variant="secondary" icon={<Icon.Edit width={15} height={15} />} onClick={() => setEditOpen(true)}>Edit</Button>
            )}
            {isAdmin && !isSelf && account.is_active && (
              <Button variant="ghost" loading={imping} icon={<Icon.Logout width={15} height={15} />} onClick={loginAs}>Login as</Button>
            )}
            {canUpdate && !isSelf && (
              <Button variant={account.is_active ? "danger" : "secondary"} loading={toggling} onClick={toggleStatus}>
                {account.is_active ? "Block" : "Unblock"}
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Financials */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Balance" value={<Money amount={account.balance} />} icon={<Icon.Card width={18} height={18} />} tone={account.balance < 0 ? "amber" : "emerald"} footnote={account.balance < 0 ? "overdue" : "available funds"} />
        <StatCard label="Reserved (held)" value={<Money amount={account.held} />} icon={<Icon.Receipt width={18} height={18} />} tone="brand" footnote="pending withdrawals" />
        <StatCard label="Credit limit" value={<Money amount={account.credit_limit} />} icon={<Icon.Shield width={18} height={18} />} tone="violet" footnote="overdue allowance" />
        <StatCard label="Available" value={<Money amount={available} />} icon={<Icon.Trend width={18} height={18} />} tone="sky" footnote="balance + credit" />
      </div>

      {/* Charges & Commissions */}
      <UserChargesCard account={account} canEdit={canManageBalance || canUpdate} />

      {/* MFS Cash Points (agents & partners) */}
      {(account.role === "agent" || account.role === "partner") && (
        <MfsAccountsCard userId={account.id} canManage={canUpdate || isSelf} />
      )}

      {/* Ledger */}
      <Card>
        <CardHeader title="Transaction history" subtitle={`${txns.length} entries`} />
        {txns.length === 0 ? (
          <EmptyState icon={<Icon.Receipt width={20} height={20} />} title="No transactions yet" body="Add or withdraw funds to create ledger entries." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-5 py-2.5">Reference</th>
                  <th className="px-5 py-2.5">Kind</th>
                  <th className="px-5 py-2.5 text-right">Amount</th>
                  <th className="px-5 py-2.5 text-right">Balance after</th>
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5 text-right">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {txns.map((t) => (
                  <tr key={t.id} className={cn("transition-colors hover:bg-slate-50/70", (t.status === "failed" || t.status === "reversed") && "opacity-70")}>
                    <td className="px-5 py-3"><span className="tnum text-[12px] text-slate-500">{t.reference}</span></td>
                    <td className="px-5 py-3">
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-slate-700">
                        <span className={cn("h-1.5 w-1.5 rounded-full", t.type === "credit" ? "bg-emerald-500" : "bg-amber-500")} />
                        {KIND_LABEL[t.kind] ?? t.kind}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <span className={cn("tnum font-semibold", t.type === "credit" ? "text-emerald-700" : "text-amber-700")}>
                        {t.type === "credit" ? "+" : "−"}<Money amount={t.amount} />
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right"><span className={cn("tnum", t.balance_after < 0 ? "text-rose-600" : "text-slate-700")}><Money amount={t.balance_after} /></span></td>
                    <td className="px-5 py-3">
                      <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset capitalize", STATUS_CLS[t.status] ?? "bg-slate-100 text-slate-600 ring-slate-500/15")}>
                        {t.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right text-[12px] text-slate-500">{timeAgo(t.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {canManageBalance && (
        <MoneyDrawer open={moneyOpen} onClose={() => setMoneyOpen(false)} account={account} initialDirection={moneyDir} />
      )}
      {canUpdate && (
        <EditAccountDrawer open={editOpen} onClose={() => setEditOpen(false)} account={account} currentUser={me} />
      )}
    </>
  );
}
