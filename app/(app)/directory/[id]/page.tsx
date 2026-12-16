"use client";

import { Suspense, useState } from "react";
import dynamic from "next/dynamic";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import { startImpersonation, type KYCStatus } from "@/store/authSlice";
import {
  useApproveTransactionMutation,
  useGetPartnerAgentsQuery,
  useGetUserQuery,
  useGetUsersQuery,
  useGetUserTransactionsQuery,
  useImpersonateMutation,
  useRejectTransactionMutation,
  useReviewKYCMutation,
  useSubmitDraftMutation,
  useUpdateUserStatusMutation,
} from "@/store/apiSlice";
const MoneyDrawer = dynamic(() => import("../MoneyDrawer").then((m) => m.MoneyDrawer), { ssr: false });
const EditAccountDrawer = dynamic(() => import("../EditAccountDrawer").then((m) => m.EditAccountDrawer), { ssr: false });
const DeleteAccountModal = dynamic(() => import("../DeleteAccountModal").then((m) => m.DeleteAccountModal), { ssr: false });
const SetPasswordModal = dynamic(() => import("@/components/ui/SetPasswordModal").then((m) => m.SetPasswordModal), { ssr: false });
import { formatBytes, optimizeFileToDataUrl } from "@/lib/image";
import { Icon } from "@/components/ui/Icons";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { MfsAccountsCard } from "@/components/ui/MfsAccountsCard";
import { UserChargesCard } from "@/components/ui/UserChargesCard";
import { cn, formatDate, profilePath, roleStyle, slugify, timeAgo } from "@/lib/cn";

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

const KYC_BADGE: Record<KYCStatus, { label: string; cls: string; dot: string }> = {
  pending: { label: "KYC Pending", cls: "bg-amber-50 text-amber-700 ring-amber-600/20", dot: "bg-amber-500" },
  verified: { label: "KYC Verified", cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20", dot: "bg-emerald-500" },
  rejected: { label: "KYC Rejected", cls: "bg-rose-50 text-rose-700 ring-rose-600/20", dot: "bg-rose-500" },
};

function ProfilePageInner() {
  const params = useParams();
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const rawParam = decodeURIComponent(String(params?.id ?? "")).trim();
  const idMatch = rawParam.match(/^(\d+)(?:-|$)/);
  const numericParam = idMatch ? Number(idMatch[1]) : 0;
  const routeRole = pathname.startsWith("/agents/")
    ? "agent"
    : pathname.startsWith("/merchants/")
      ? "merchant"
      : pathname.startsWith("/network/")
        ? "partner"
        : null;

  const { user: me, has, canDeleteUsers } = usePermissions();
  const canManageBalance = useAppSelector((st) => st.auth.permissions.includes("balance:manage"));
  const canUpdate = has("users:update", "agents:manage");
  const canApprove = has("transactions:approve");
  const isAdmin = me?.role === "admin";

  const { data: allUsersData, isLoading: loadingAll } = useGetUsersQuery(undefined, {
    skip: numericParam > 0 || !rawParam,
  });

  const resolvedId = (() => {
    if (numericParam > 0) return numericParam;
    const list = allUsersData?.users ?? [];
    const pool = routeRole ? list.filter((u) => u.role === routeRole) : list;
    const targetSlug = rawParam.toLowerCase();
    const match =
      pool.find((u) => slugify(u.name) === targetSlug) ??
      pool.find((u) => u.email.split("@")[0].toLowerCase() === targetSlug) ??
      list.find((u) => slugify(u.name) === targetSlug) ??
      list.find((u) => u.email.split("@")[0].toLowerCase() === targetSlug);
    return match?.id ?? 0;
  })();

  const id = resolvedId;

  const { data, isLoading: loadingUser, isError } = useGetUserQuery(id, { skip: !id });
  const isLoading = loadingUser || (!numericParam && loadingAll && !id);
  const { data: ledger } = useGetUserTransactionsQuery(id, { skip: !id });
  const account = data?.user;
  const { data: partnerAgentsData } = useGetPartnerAgentsQuery(id, {
    skip: !id || account?.role !== "partner",
  });
  const { data: partnersData } = useGetUsersQuery(
    { role: "partner" },
    { skip: !isAdmin || account?.role !== "agent" }
  );

  const [impersonate, { isLoading: imping }] = useImpersonateMutation();
  const [updateStatus, { isLoading: toggling }] = useUpdateUserStatusMutation();
  const [reviewKYC, { isLoading: reviewingKyc }] = useReviewKYCMutation();
  const [approveTxn] = useApproveTransactionMutation();
  const [rejectTxn] = useRejectTransactionMutation();
  const [submitDraft] = useSubmitDraftMutation();

  const [moneyOpen, setMoneyOpen] = useState(false);
  const [moneyDir, setMoneyDir] = useState<"add" | "withdraw">("add");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [kycNote, setKycNote] = useState("");
  const [kycPartnerId, setKycPartnerId] = useState("");
  const [kycPhoneDraft, setKycPhoneDraft] = useState<string | null>(null);
  const [kycNidDraft, setKycNidDraft] = useState<string | null>(null);
  const [kycBusinessDraft, setKycBusinessDraft] = useState<string | null>(null);
  const [kycPhotoDraft, setKycPhotoDraft] = useState<string | null>(null);
  const [kycDocumentDraft, setKycDocumentDraft] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ src: string; alt: string } | null>(null);
  const [activeTab, setActiveTab] = useState<"profile" | "transactions" | "charges" | "mfs">("profile");
  const [txnFilter, setTxnFilter] = useState<"all" | "pending" | "completed" | "draft">("all");
  const [busyTxnId, setBusyTxnId] = useState<number | null>(null);

  const txns = ledger?.transactions ?? [];
  const partnerAgents = partnerAgentsData?.agents ?? [];
  const partners = (partnersData?.users ?? []).filter((p) => p.is_active);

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
  const kycStatus: KYCStatus = account.kyc_status ?? "verified";
  const kb = KYC_BADGE[kycStatus];
  const pendingTxns = txns.filter((t) => t.status === "pending");
  const filteredTxns = txnFilter === "all" ? txns : txns.filter((t) => t.status === txnFilter);

  const effectivePhone = kycPhoneDraft ?? account.kyc_phone ?? "";
  const effectiveNid = kycNidDraft ?? account.kyc_nid ?? "";
  const effectiveBusiness = kycBusinessDraft ?? account.kyc_business ?? "";
  const effectivePhoto = kycPhotoDraft ?? account.kyc_photo ?? "";
  const effectiveDocument = kycDocumentDraft ?? account.kyc_document ?? "";

  const handleKycImageUpload = async (setter: (v: string) => void, file?: File | null) => {
    if (!file) return;
    try {
      const res = await optimizeFileToDataUrl(file);
      setter(res.dataUrl);
      if (res.wasOptimized) {
        dispatch(
          pushToast({
            tone: "info",
            title: "Image optimized",
            body: `Compressed ${formatBytes(res.originalBytes)} → ${formatBytes(res.finalBytes)}`,
          })
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not process image.";
      dispatch(pushToast({ tone: "danger", title: "Upload failed", body: msg }));
    }
  };

  const handleKycReview = async (status: "verified" | "rejected" | "pending") => {
    const noteToSend = kycNote.trim() || account.kyc_note || "";
    if (status === "rejected" && !noteToSend) {
      dispatch(pushToast({ tone: "warning", title: "Reason required", body: "Enter a note explaining why KYC is rejected." }));
      return;
    }
    try {
      await reviewKYC({
        id: account.id,
        status,
        note: noteToSend,
        partner_id: account.role === "agent" && kycPartnerId ? Number(kycPartnerId) : undefined,
        kyc_phone: effectivePhone,
        kyc_nid: effectiveNid,
        kyc_business: effectiveBusiness,
        kyc_photo: effectivePhoto,
        kyc_document: effectiveDocument,
      }).unwrap();
      dispatch(
        pushToast({
          tone: status === "verified" ? "success" : status === "rejected" ? "warning" : "info",
          title: status === "verified" ? "KYC saved & verified" : status === "rejected" ? "KYC rejected" : "KYC saved",
          body: `${account.name} KYC updated.`,
        })
      );
      setKycNote("");
      setKycPhoneDraft(null);
      setKycNidDraft(null);
      setKycBusinessDraft(null);
      setKycPhotoDraft(null);
      setKycDocumentDraft(null);
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "KYC update failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  const handleTxnAction = async (txnId: number, ref: string, action: "approve" | "reject" | "submit") => {
    setBusyTxnId(txnId);
    try {
      if (action === "approve") await approveTxn({ id: txnId }).unwrap();
      else if (action === "reject") await rejectTxn({ id: txnId }).unwrap();
      else await submitDraft(txnId).unwrap();
      dispatch(
        pushToast({
          tone: action === "reject" ? "warning" : "success",
          title: `${action === "approve" ? "Approved" : action === "reject" ? "Rejected" : "Submitted"} · ${ref}`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Action failed", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setBusyTxnId(null);
    }
  };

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

  const backTarget = pathname.startsWith("/agents/")
    ? { label: "Back to Agents", href: "/agents" }
    : pathname.startsWith("/merchants/")
      ? { label: "Back to Merchants", href: "/merchants" }
      : pathname.startsWith("/network/")
        ? { label: "Back to Partner Network", href: "/network" }
        : account.role === "agent"
          ? { label: "Back to Agents", href: "/agents" }
          : account.role === "merchant"
            ? { label: "Back to Merchants", href: "/merchants" }
            : account.role === "partner"
              ? { label: "Back to Partner Network", href: "/network" }
              : { label: "Back to Directory", href: "/directory" };

  return (
    <>
      <PageHeader
        title={account.name}
        description={`${s.label} account · joined ${formatDate(account.created_at)}`}
        icon={<Icon.User width={20} height={20} />}
        back={{ label: backTarget.label, onClick: () => router.push(backTarget.href) }}
      />

      {/* Identity + actions */}
      <Card className="mb-6">
        <div className="flex flex-col gap-5 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name={account.name} size="lg" color={s.avatar} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-slate-900">{account.name}</h2>
                <Badge className={s.badge} dot={s.dot}>{s.label}</Badge>
                {account.role !== "admin" && (
                  <Badge className={kb.cls} dot={kb.dot}>{kb.label}</Badge>
                )}
                {isSelf && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-500">You</span>}
              </div>
              <p className="mt-0.5 text-[13px] text-slate-500">{account.email}</p>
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
            {isAdmin && (
              <Button variant="secondary" icon={<Icon.Lock width={15} height={15} />} onClick={() => setPasswordOpen(true)}>
                Change password
              </Button>
            )}
            {isAdmin && !isSelf && account.is_active && (
              <Button variant="ghost" loading={imping} icon={<Icon.Logout width={15} height={15} />} onClick={loginAs}>Login as</Button>
            )}
            {canUpdate && !isSelf && (
              <Button variant={account.is_active ? "danger" : "secondary"} loading={toggling} onClick={toggleStatus}>
                {account.is_active ? "Block" : "Unblock"}
              </Button>
            )}
            {canDeleteUsers && !isSelf && (
              <Button variant="danger" icon={<Icon.X width={15} height={15} />} onClick={() => setDeleteOpen(true)}>
                Delete
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Financials — slim 4-column strip */}
      <Card className="mb-4 grid grid-cols-2 divide-y divide-line-soft sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {[
          {
            label: "Balance",
            value: <Money amount={account.balance} />,
            hint: account.balance < 0 ? "overdue" : "available funds",
            icon: <Icon.Card width={14} height={14} />,
            tone: account.balance < 0 ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600",
          },
          {
            label: "Reserved (held)",
            value: <Money amount={account.held} />,
            hint: "pending withdrawals",
            icon: <Icon.Receipt width={14} height={14} />,
            tone: "bg-brand-50 text-brand-600",
          },
          {
            label: "Credit limit",
            value: <Money amount={account.credit_limit} />,
            hint: "overdue allowance",
            icon: <Icon.Shield width={14} height={14} />,
            tone: "bg-violet-50 text-violet-600",
          },
          {
            label: "Available",
            value: <Money amount={available} />,
            hint: "balance + credit",
            icon: <Icon.Trend width={14} height={14} />,
            tone: "bg-sky-50 text-sky-600",
          },
        ].map((c) => (
          <div key={c.label} className="min-w-0 px-3.5 py-2.5">
            <div className="flex items-center gap-1.5">
              <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded", c.tone)}>
                {c.icon}
              </span>
              <p className="truncate text-[11.5px] font-medium text-slate-500">{c.label}</p>
            </div>
            <p className="tnum mt-1 truncate text-[17px] font-semibold leading-none tracking-[-0.02em] text-slate-900">
              {c.value}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-slate-400">{c.hint}</p>
          </div>
        ))}
      </Card>

      {/* Profile Tabs */}
      <div className="mb-4 h-scroll flex items-center gap-1 overflow-x-auto whitespace-nowrap rounded-xl border border-line bg-sunken/70 p-1">
        {(
          [
            { id: "profile", label: "Profile & KYC", badge: kycStatus === "pending" ? "Pending" : undefined },
            { id: "transactions", label: "Transactions", badge: pendingTxns.length > 0 ? String(pendingTxns.length) : undefined },
            { id: "charges", label: "Charges & Rates" },
            ...(account.role === "agent" || account.role === "partner"
              ? [{ id: "mfs", label: "MFS Numbers" }]
              : []),
          ] as { id: "profile" | "transactions" | "charges" | "mfs"; label: string; badge?: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={cn(
              "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12.5px] font-semibold transition-all",
              activeTab === t.id
                ? "bg-white text-slate-900 shadow-card"
                : "text-slate-500 hover:text-slate-800"
            )}
          >
            {t.label}
            {t.badge && (
              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10.5px] font-semibold leading-none text-amber-700">
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab 1: Profile & KYC */}
      {activeTab === "profile" && (
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Personal & Account Information"
              subtitle="Registered account details and hierarchy"
            />
            <dl className="grid grid-cols-1 gap-px bg-line-soft sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Full name", account.name],
                ["Email address", account.email],
                ["Role", s.label],
                ["Account status", account.is_active ? "Active" : "Blocked"],
                ["Partner", account.partner_name || (account.role === "agent" ? "Unassigned" : "—")],
                ["KYC status", kb.label.replace("KYC ", "")],
                ["Joined", formatDate(account.created_at)],
                ["Last updated", formatDate(account.updated_at)],
              ].map(([label, val]) => (
                <div key={label} className="bg-white px-4 py-3">
                  <dt className="text-[11px] font-medium text-slate-400">{label}</dt>
                  <dd className="mt-0.5 truncate text-[13px] font-medium text-slate-900">{val}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {account.role !== "admin" && (
            <Card>
              <CardHeader
                title="KYC & Identity Details"
                subtitle="NID, phone, business info, and admin verification status"
                action={<Badge className={kb.cls} dot={kb.dot}>{kb.label}</Badge>}
              />
              <div className="space-y-4 p-4 sm:p-5">
                {isAdmin ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <Field label="Phone / Telegram">
                      <Input value={effectivePhone} onChange={(e) => setKycPhoneDraft(e.target.value)} placeholder="017XXXXXXXX" />
                    </Field>
                    <Field label="NID / Passport / Trade ID">
                      <Input value={effectiveNid} onChange={(e) => setKycNidDraft(e.target.value)} placeholder="1234567890" className="font-mono" />
                    </Field>
                    <Field label="Business / Shop">
                      <Input value={effectiveBusiness} onChange={(e) => setKycBusinessDraft(e.target.value)} placeholder="Acme Enterprise" />
                    </Field>
                  </div>
                ) : (
                  <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="rounded-lg border border-line-soft bg-sunken/40 px-3.5 py-2.5">
                      <dt className="text-[11px] text-slate-400">Phone / Telegram</dt>
                      <dd className="mt-0.5 text-[13px] font-medium text-slate-900">{account.kyc_phone || "—"}</dd>
                    </div>
                    <div className="rounded-lg border border-line-soft bg-sunken/40 px-3.5 py-2.5">
                      <dt className="text-[11px] text-slate-400">NID / Passport / Trade ID</dt>
                      <dd className="mt-0.5 font-mono text-[13px] font-medium text-slate-900">{account.kyc_nid || "—"}</dd>
                    </div>
                    <div className="rounded-lg border border-line-soft bg-sunken/40 px-3.5 py-2.5">
                      <dt className="text-[11px] text-slate-400">Business / Shop</dt>
                      <dd className="mt-0.5 text-[13px] font-medium text-slate-900">{account.kyc_business || "—"}</dd>
                    </div>
                  </dl>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-line bg-sunken/30 p-3.5">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-[12px] font-medium text-slate-700">User Photo / Selfie</p>
                      {isAdmin && (
                        <div className="flex items-center gap-2">
                          <label className="inline-flex h-7.5 cursor-pointer items-center gap-1 rounded-md border border-line bg-white px-2.5 text-[11.5px] font-medium text-slate-700 hover:bg-slate-50">
                            <Icon.Plus width={12} height={12} />
                            {effectivePhoto ? "Change" : "Upload"}
                            <input type="file" accept="image/*" className="hidden" onChange={(e) => { void handleKycImageUpload(setKycPhotoDraft, e.target.files?.[0]); e.target.value = ""; }} />
                          </label>
                          {effectivePhoto && (
                            <button type="button" onClick={() => setKycPhotoDraft("")} className="cursor-pointer text-[11.5px] text-rose-600 hover:underline">
                              Remove
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    {effectivePhoto ? (
                      <button
                        type="button"
                        onClick={() => setPreviewImage({ src: effectivePhoto, alt: "User Photo / Selfie" })}
                        className="group relative block w-full cursor-zoom-in overflow-hidden rounded-lg border border-line bg-white p-1.5"
                        title="Click to view full size"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={effectivePhoto} alt="User photo" className="max-h-48 w-full object-contain transition-transform duration-150 group-hover:scale-[1.02]" />
                      </button>
                    ) : (
                      <p className="py-6 text-center text-[12px] text-slate-400">No photo uploaded</p>
                    )}
                  </div>

                  <div className="rounded-xl border border-line bg-sunken/30 p-3.5">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-[12px] font-medium text-slate-700">KYC Document (NID / License)</p>
                      {isAdmin && (
                        <div className="flex items-center gap-2">
                          <label className="inline-flex h-7.5 cursor-pointer items-center gap-1 rounded-md border border-line bg-white px-2.5 text-[11.5px] font-medium text-slate-700 hover:bg-slate-50">
                            <Icon.Plus width={12} height={12} />
                            {effectiveDocument ? "Change" : "Upload"}
                            <input type="file" accept="image/*" className="hidden" onChange={(e) => { void handleKycImageUpload(setKycDocumentDraft, e.target.files?.[0]); e.target.value = ""; }} />
                          </label>
                          {effectiveDocument && (
                            <button type="button" onClick={() => setKycDocumentDraft("")} className="cursor-pointer text-[11.5px] text-rose-600 hover:underline">
                              Remove
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    {effectiveDocument ? (
                      effectiveDocument.startsWith("data:image") || /\.(png|jpe?g|webp|gif|svg)$/i.test(effectiveDocument) ? (
                        <button
                          type="button"
                          onClick={() => setPreviewImage({ src: effectiveDocument, alt: "KYC Document (NID / License)" })}
                          className="group relative block w-full cursor-zoom-in overflow-hidden rounded-lg border border-line bg-white p-1.5"
                          title="Click to view full size"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={effectiveDocument} alt="KYC document" className="max-h-48 w-full object-contain transition-transform duration-150 group-hover:scale-[1.02]" />
                        </button>
                      ) : (
                        <a href={effectiveDocument} target="_blank" rel="noreferrer" className="block break-all text-[12.5px] text-brand-600 underline">
                          {effectiveDocument}
                        </a>
                      )
                    ) : (
                      <p className="py-6 text-center text-[12px] text-slate-400">No document uploaded</p>
                    )}
                  </div>
                </div>

                {account.kyc_note && (
                  <p className="rounded-lg border border-line bg-sunken/50 px-3 py-2 text-[12px] text-slate-600">
                    <span className="font-semibold text-slate-800">Review note:</span> {account.kyc_note}
                  </p>
                )}

                {isAdmin && (
                  <div className="flex flex-col gap-3 border-t border-line-soft pt-3.5 lg:flex-row lg:items-end">
                    {account.role === "agent" && partners.length > 0 && (
                      <div className="w-full lg:w-[220px]">
                        <Field label="Assign partner">
                          <Select value={kycPartnerId || (account.partner_id ? String(account.partner_id) : "")} onChange={(e) => setKycPartnerId(e.target.value)}>
                            <option value="">Keep current / none</option>
                            {partners.map((p) => (
                              <option key={p.id} value={String(p.id)}>{p.name}</option>
                            ))}
                          </Select>
                        </Field>
                      </div>
                    )}
                    <div className="flex-1">
                      <Field label="Verification note" hint="required if rejecting">
                        <Input
                          value={kycNote}
                          onChange={(e) => setKycNote(e.target.value)}
                          placeholder="e.g. NID verified / Document unclear"
                        />
                      </Field>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button variant="secondary" loading={reviewingKyc} onClick={() => handleKycReview(kycStatus)}>
                        Save KYC
                      </Button>
                      {kycStatus !== "verified" && (
                        <Button variant="primary" loading={reviewingKyc} onClick={() => handleKycReview("verified")}>
                          Verify &amp; Approve
                        </Button>
                      )}
                      {kycStatus === "verified" && (
                        <Button variant="secondary" loading={reviewingKyc} onClick={() => handleKycReview("pending")}>
                          Set Pending
                        </Button>
                      )}
                      {kycStatus !== "rejected" && (
                        <Button variant="danger" loading={reviewingKyc} onClick={() => handleKycReview("rejected")}>
                          Reject
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          )}

          {account.role === "partner" && (
            <Card>
              <CardHeader
                title="Assigned Agents"
                subtitle={`${partnerAgents.length} cash-point agents under ${account.name}`}
              />
              {partnerAgents.length === 0 ? (
                <p className="px-5 py-4 text-[13px] text-slate-500">No agents assigned to this partner yet.</p>
              ) : (
                <div className="divide-y divide-line-soft">
                  {partnerAgents.map((ag) => (
                  <button
                    key={ag.id}
                    onClick={() => router.push(profilePath(ag))}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={ag.name} size="sm" color={roleStyle("agent").avatar} />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-slate-900">{ag.name}</p>
                        <p className="truncate text-[11.5px] text-slate-500">{ag.email}</p>
                      </div>
                    </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="tnum text-[13px] font-semibold text-slate-900"><Money amount={ag.balance} /></span>
                        <span className={cn("text-[11.5px] font-medium", ag.is_active ? "text-emerald-700" : "text-rose-600")}>
                          {ag.is_active ? "Active" : "Blocked"}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {/* Tab 3: Charges & Commissions */}
      {activeTab === "charges" && (
        <UserChargesCard account={account} canEdit={canManageBalance || canUpdate} />
      )}

      {/* Tab 4: MFS Cash Points */}
      {activeTab === "mfs" && (account.role === "agent" || account.role === "partner") && (
        <MfsAccountsCard userId={account.id} canManage={canUpdate || isSelf} />
      )}

      {/* Tab 2: Ledger */}
      {activeTab === "transactions" && (
      <Card>
        <CardHeader
          title="Transaction history"
          subtitle={`${filteredTxns.length} of ${txns.length} entries${pendingTxns.length ? ` · ${pendingTxns.length} pending` : ""}`}
          action={
            <div className="flex items-center gap-1 rounded-lg bg-sunken p-1">
              {(
                [
                  { v: "all", l: "All" },
                  { v: "pending", l: `Pending (${pendingTxns.length})` },
                  { v: "completed", l: "Completed" },
                  { v: "draft", l: "Drafts" },
                ] as const
              ).map((t) => (
                <button
                  key={t.v}
                  onClick={() => setTxnFilter(t.v)}
                  className={cn(
                    "cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-all",
                    txnFilter === t.v ? "bg-white text-slate-900 shadow-card" : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  {t.l}
                </button>
              ))}
            </div>
          }
        />
        {filteredTxns.length === 0 ? (
          <EmptyState icon={<Icon.Receipt width={20} height={20} />} title="No transactions yet" body="Add or withdraw funds to create ledger entries." />
        ) : (
          <div className="h-scroll overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-4 py-2.5">Reference</th>
                  <th className="px-3 py-2.5">Kind</th>
                  <th className="px-3 py-2.5 text-right">Amount</th>
                  <th className="px-3 py-2.5 text-right">Balance after</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">When</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {filteredTxns.map((t) => (
                  <tr key={t.id} className={cn("transition-colors hover:bg-slate-50/70", (t.status === "failed" || t.status === "reversed") && "opacity-70")}>
                    <td className="px-4 py-2.5">
                      <span className="tnum text-[12px] font-medium text-slate-700">{t.reference}</span>
                      {t.note && <p className="truncate max-w-[180px] text-[11px] text-slate-400">{t.note}</p>}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-slate-700">
                        <span className={cn("h-1.5 w-1.5 rounded-full", t.type === "credit" ? "bg-emerald-500" : "bg-amber-500")} />
                        {KIND_LABEL[t.kind] ?? t.kind}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <span className={cn("tnum font-semibold", t.type === "credit" ? "text-emerald-700" : "text-amber-700")}>
                        {t.type === "credit" ? "+" : "−"}<Money amount={t.amount} />
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap"><span className={cn("tnum", t.balance_after < 0 ? "text-rose-600" : "text-slate-700")}><Money amount={t.balance_after} /></span></td>
                    <td className="px-3 py-2.5">
                      <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset capitalize", STATUS_CLS[t.status] ?? "bg-slate-100 text-slate-600 ring-slate-500/15")}>
                        {t.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap text-[12px] text-slate-500">{timeAgo(t.created_at)}</td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {t.status === "pending" && canApprove ? (
                        <div className="inline-flex items-center gap-1.5">
                          <Button size="sm" variant="primary" loading={busyTxnId === t.id} onClick={() => handleTxnAction(t.id, t.reference, "approve")}>
                            Approve
                          </Button>
                          <Button size="sm" variant="danger" loading={busyTxnId === t.id} onClick={() => handleTxnAction(t.id, t.reference, "reject")}>
                            Reject
                          </Button>
                        </div>
                      ) : t.status === "draft" && (canApprove || isSelf) ? (
                        <Button size="sm" variant="secondary" loading={busyTxnId === t.id} onClick={() => handleTxnAction(t.id, t.reference, "submit")}>
                          Submit
                        </Button>
                      ) : (
                        <span className="text-[11.5px] text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      )}

      {canManageBalance && (
        <MoneyDrawer open={moneyOpen} onClose={() => setMoneyOpen(false)} account={account} initialDirection={moneyDir} />
      )}
      {canUpdate && (
        <EditAccountDrawer open={editOpen} onClose={() => setEditOpen(false)} account={account} currentUser={me} />
      )}
      {canDeleteUsers && (
        <DeleteAccountModal
          target={deleteOpen ? account : null}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => router.push(backTarget.href)}
        />
      )}
      {isAdmin && (
        <SetPasswordModal
          user={passwordOpen ? account : null}
          onClose={() => setPasswordOpen(false)}
        />
      )}
      <ImageLightbox
        src={previewImage?.src ?? null}
        alt={previewImage?.alt}
        onClose={() => setPreviewImage(null)}
      />
    </>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={null}>
      <ProfilePageInner />
    </Suspense>
  );
}
