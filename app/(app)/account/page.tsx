"use client";

import Link from "next/link";
import { useState } from "react";
import { useAppDispatch, useAppSelector, usePermissions } from "@/store/hooks";
import { logout, updateToken } from "@/store/authSlice";
import { clearNotices, pushToast } from "@/store/uiSlice";
import {
  useChangePasswordMutation,
  useGetMeQuery,
  useGetUserTransactionsQuery,
  useSubmitKYCMutation,
  useUpdateProfileMutation,
} from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
} from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { formatBytes, optimizeFileToDataUrl } from "@/lib/image";
import { cn, describePermission, formatDate, roleStyle } from "@/lib/cn";

export default function AccountPage() {
  const dispatch = useAppDispatch();
  const { user, permissions } = usePermissions();
  const noticeCount = useAppSelector((s) => s.ui.notices.length);

  // Re-validates the session against the API and refreshes permissions.
  const { isFetching, refetch } = useGetMeQuery();
  const { data: recentTxnsData } = useGetUserTransactionsQuery(
    { id: user?.id ?? 0, limit: 5 },
    { skip: !user?.id }
  );
  const recentTxns = recentTxnsData?.transactions ?? [];
  const isBusinessRole =
    user?.role === "agent" || user?.role === "partner" || user?.role === "merchant";
  const [submitKYC, { isLoading: savingKyc }] = useSubmitKYCMutation();
  const [updateProfile, { isLoading: savingProfile }] = useUpdateProfileMutation();
  const [changePassword, { isLoading: savingPassword }] = useChangePasswordMutation();

  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(user?.name ?? "");
  const [redirectUrlInput, setRedirectUrlInput] = useState(user?.redirect_url ?? "");
  const [successUrlInput, setSuccessUrlInput] = useState(user?.success_url ?? "");

  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [kycPhone, setKycPhone] = useState(user?.kyc_phone ?? "");
  const [kycNid, setKycNid] = useState(user?.kyc_nid ?? "");
  const [kycBusiness, setKycBusiness] = useState(user?.kyc_business ?? "");
  const [kycPhoto, setKycPhoto] = useState(user?.kyc_photo ?? "");
  const [kycDocument, setKycDocument] = useState(user?.kyc_document ?? "");
  const [editingKyc, setEditingKyc] = useState(false);
  const [previewImg, setPreviewImg] = useState<{ title: string; src: string } | null>(null);

  if (!user) return null;
  const rs = roleStyle(user.role);
  const kycStatus = user.kyc_status ?? "verified";

  const openKycEdit = () => {
    setKycPhone(user.kyc_phone ?? "");
    setKycNid(user.kyc_nid ?? "");
    setKycBusiness(user.kyc_business ?? "");
    setKycPhoto(user.kyc_photo ?? "");
    setKycDocument(user.kyc_document ?? "");
    setEditingKyc(true);
  };

  const handleAvatarUpload = async (file?: File | null) => {
    if (!file) return;
    try {
      const res = await optimizeFileToDataUrl(file, 220 * 1024);
      await updateProfile({ avatar_url: res.dataUrl }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "Profile photo updated",
          body: res.wasOptimized
            ? `Optimized ${formatBytes(res.originalBytes)} → ${formatBytes(res.finalBytes)}`
            : "Your profile avatar has been updated.",
        })
      );
      refetch();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not update profile photo.";
      dispatch(pushToast({ tone: "danger", title: "Upload failed", body: msg }));
    }
  };

  const handleAvatarRemove = async () => {
    try {
      await updateProfile({ avatar_url: "" }).unwrap();
      dispatch(pushToast({ tone: "info", title: "Profile photo removed" }));
      refetch();
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Update failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  const handleNameSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (trimmed.length < 2) {
      dispatch(pushToast({ tone: "warning", title: "Name too short", body: "Enter at least 2 characters." }));
      return;
    }
    try {
      await updateProfile({ name: trimmed }).unwrap();
      setEditingName(false);
      dispatch(pushToast({ tone: "success", title: "Profile name updated" }));
      refetch();
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Update failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.length < 6) {
      dispatch(pushToast({ tone: "warning", title: "Password too short", body: "New password must be at least 6 characters." }));
      return;
    }
    if (newPass !== confirmPass) {
      dispatch(pushToast({ tone: "warning", title: "Mismatch", body: "New password and confirmation do not match." }));
      return;
    }
    try {
      const res = await changePassword({ current_password: curPass, new_password: newPass }).unwrap();
      if (res.token) {
        dispatch(updateToken(res.token));
      }
      setCurPass("");
      setNewPass("");
      setConfirmPass("");
      dispatch(pushToast({ tone: "success", title: "Password updated", body: "Your password has been changed." }));
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Change failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  const handleImageUpload = async (
    setter: (v: string) => void,
    file?: File | null,
    allowPdf = false
  ) => {
    if (!file) return;
    try {
      const res = await optimizeFileToDataUrl(file, { allowPdf });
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
      const msg = err instanceof Error ? err.message : "Could not process file.";
      dispatch(pushToast({ tone: "danger", title: "Upload failed", body: msg }));
    }
  };

  const handleKycSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await submitKYC({
        kyc_phone: kycPhone,
        kyc_nid: kycNid,
        kyc_business: kycBusiness,
        kyc_photo: kycPhoto,
        kyc_document: kycDocument,
      }).unwrap();
      setEditingKyc(false);
      dispatch(pushToast({ tone: "success", title: "KYC submitted", body: "Your KYC details are now pending admin review." }));
      refetch();
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Submission failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  const grouped = permissions.reduce<Record<string, string[]>>((acc, p) => {
    const { group } = describePermission(p);
    (acc[group] ??= []).push(p);
    return acc;
  }, {});

  return (
    <>
      <PageHeader
        title="Account"
        description="Your profile, balance, recent activity, session security, and role permissions."
        icon={<Icon.User width={20} height={20} />}
      />

      {/* Top Account Summary Strip */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-slate-500">Account ID &amp; Role</span>
            <Badge className={rs.badge} dot={rs.dot}>
              {rs.label}
            </Badge>
          </div>
          <p className="mt-2 font-mono text-[20px] font-bold tracking-tight text-slate-900">
            #{user.id}
          </p>
          <p className="mt-0.5 text-[11.5px] text-slate-400">
            {user.is_active ? "Active account" : "Account disabled"} · Joined {formatDate(user.created_at)}
          </p>
        </Card>

        <Card className="p-4">
          <span className="text-[12px] font-medium text-slate-500">Available Balance</span>
          <p className="mt-2 font-mono text-[20px] font-bold tracking-tight text-slate-900">
            ৳{(user.balance ?? 0).toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11.5px] text-slate-400">
            Held: <span className="font-mono text-slate-600">৳{(user.held ?? 0).toLocaleString()}</span>
          </p>
        </Card>

        <Card className="p-4">
          <span className="text-[12px] font-medium text-slate-500">Credit Limit</span>
          <p className="mt-2 font-mono text-[20px] font-bold tracking-tight text-slate-900">
            ৳{(user.credit_limit ?? 0).toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11.5px] text-slate-400">
            Spendable:{" "}
            <span className="font-mono text-slate-600">
              ৳{((user.balance ?? 0) + (user.credit_limit ?? 0)).toLocaleString()}
            </span>
          </p>
        </Card>

        <Card className="p-4">
          <span className="text-[12px] font-medium text-slate-500">
            {isBusinessRole ? "KYC & Permissions" : "Access & Permissions"}
          </span>
          <p className="mt-2 font-mono text-[20px] font-bold tracking-tight text-slate-900">
            {permissions.length} <span className="font-sans text-[13px] font-medium text-slate-500">grants</span>
          </p>
          <p className="mt-0.5 text-[11.5px] text-slate-400">
            {isBusinessRole ? `KYC: ${kycStatus.toUpperCase()}` : `Last updated ${formatDate(user.updated_at)}`}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader
              title="Profile"
              subtitle="Read from the gateway on every sign-in"
              action={
                <Button
                  size="sm"
                  loading={isFetching}
                  onClick={() => refetch()}
                  icon={<Icon.Spark width={14} height={14} />}
                >
                  Refresh
                </Button>
              }
            />
            <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
              <div className="relative shrink-0">
                {user.avatar_url ? (
                  <button
                    type="button"
                    onClick={() => setPreviewImg({ title: user.name, src: user.avatar_url! })}
                    className="cursor-pointer rounded-full"
                    title="Click to enlarge"
                  >
                    <Avatar name={user.name} src={user.avatar_url} size="lg" color={rs.avatar} className="h-16 w-16 text-[19px]" />
                  </button>
                ) : (
                  <Avatar name={user.name} size="lg" color={rs.avatar} className="h-16 w-16 text-[19px]" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                {editingName ? (
                  <form onSubmit={handleNameSave} className="flex flex-wrap items-center gap-2">
                    <Input
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="h-8.5 w-52"
                      autoFocus
                    />
                    <Button type="submit" size="sm" variant="primary" loading={savingProfile}>
                      Save
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setEditingName(false)}>
                      Cancel
                    </Button>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-slate-900">
                      {user.name}
                    </h2>
                    <Badge className={rs.badge} dot={rs.dot}>
                      {rs.label}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => {
                        setNameInput(user.name);
                        setEditingName(true);
                      }}
                      className="cursor-pointer rounded-md px-1.5 py-0.5 text-[11.5px] font-medium text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      Edit name
                    </button>
                  </div>
                )}
                <p className="mt-1 text-[13.5px] text-slate-500">{user.email}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50">
                    <Icon.Plus width={13} height={13} />
                    {user.avatar_url ? "Change photo" : "Set profile photo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={savingProfile}
                      onChange={(e) => void handleAvatarUpload(e.target.files?.[0])}
                    />
                  </label>
                  {user.avatar_url && (
                    <button
                      type="button"
                      disabled={savingProfile}
                      onClick={() => void handleAvatarRemove()}
                      className="cursor-pointer text-[12px] font-medium text-rose-600 hover:underline"
                    >
                      Remove photo
                    </button>
                  )}
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-px border-t border-line-soft bg-line-soft sm:grid-cols-3">
              {[
                ["Account ID", `#${user.id}`],
                ["Role", rs.label],
                ["Email", user.email],
                ["Status", user.is_active ? "Active" : "Disabled"],
                ["Member since", formatDate(user.created_at)],
                ["Last updated", formatDate(user.updated_at)],
                ...(user.partner_name
                  ? [["Parent partner", user.partner_name] as [string, string]]
                  : []),
                ...(user.role === "partner"
                  ? [["Agents managed", `${user.agent_count}`] as [string, string]]
                  : []),
                ...(isBusinessRole
                  ? [["KYC status", kycStatus.toUpperCase()] as [string, string]]
                  : []),
              ].map(([k, v]) => (
                <div key={k} className="bg-white px-5 py-3.5">
                  <dt className="text-[12px] font-medium text-slate-500">{k}</dt>
                  <dd
                    className={cn(
                      "mt-0.5 text-[13.5px] font-medium",
                      k === "Status" && !user.is_active
                        ? "text-rose-600"
                        : "text-slate-900"
                    )}
                  >
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card>
            <CardHeader
              title="Recent activity"
              subtitle="Latest 5 ledger transactions for this account"
              action={
                <Link
                  href="/transactions"
                  className="text-[12.5px] font-medium text-brand-600 hover:underline"
                >
                  View all →
                </Link>
              }
            />
            {recentTxns.length === 0 ? (
              <p className="px-5 py-6 text-center text-[12.5px] text-slate-400">
                No transactions recorded for this account yet.
              </p>
            ) : (
              <div className="divide-y divide-line-soft">
                {recentTxns.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[12.5px] font-semibold text-slate-900">
                          {t.reference || `#${t.id}`}
                        </span>
                        <Badge className="bg-slate-100 text-slate-600 ring-slate-500/15">
                          {t.kind}
                        </Badge>
                        {t.method && (
                          <span className="text-[11px] uppercase text-slate-400">{t.method}</span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11.5px] text-slate-400">
                        {formatDate(t.created_at)}
                        {t.note ? ` · ${t.note}` : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-[13px] font-semibold text-slate-900">
                        ৳{Number(t.amount).toLocaleString()}
                      </p>
                      <p className="text-[11px] capitalize text-slate-500">{t.status}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {user.role === "merchant" && (
            <Card>
              <CardHeader
                title="Checkout Redirect & Success URLs"
                subtitle="Default URLs used when a payment session completes or closes"
              />
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await updateProfile({
                      redirect_url: redirectUrlInput.trim(),
                      success_url: successUrlInput.trim(),
                    }).unwrap();
                    dispatch(
                      pushToast({
                        tone: "success",
                        title: "Checkout URLs saved",
                        body: "Default redirect and success URLs updated.",
                      })
                    );
                    refetch();
                  } catch {
                    dispatch(
                      pushToast({
                        tone: "danger",
                        title: "Save failed",
                        body: "Could not save checkout URLs.",
                      })
                    );
                  }
                }}
                className="space-y-3 p-5"
              >
                <Field
                  label="Default Redirect URL"
                  hint="used when checkout closes or times out without its own redirect_url"
                >
                  <Input
                    value={redirectUrlInput}
                    onChange={(e) => setRedirectUrlInput(e.target.value)}
                    placeholder="https://yoursite.com/payment/return"
                    className="font-mono text-[13px]"
                  />
                </Field>
                <Field
                  label="Default Success URL"
                  hint="called and redirected to when a payment succeeds"
                >
                  <Input
                    value={successUrlInput}
                    onChange={(e) => setSuccessUrlInput(e.target.value)}
                    placeholder="https://yoursite.com/payment/success"
                    className="font-mono text-[13px]"
                  />
                </Field>
                <div className="flex items-center justify-end gap-2">
                  <Button type="submit" variant="primary" size="sm" loading={savingProfile}>
                    Save Checkout URLs
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {user.role !== "admin" && (
            <Card>
              <CardHeader
                title="KYC Verification"
                subtitle="Identity and business verification status"
                action={
                  <div className="flex items-center gap-2">
                    {kycStatus === "verified" && !editingKyc && (
                      <Button size="sm" variant="secondary" icon={<Icon.Edit width={13} height={13} />} onClick={openKycEdit}>
                        Update files
                      </Button>
                    )}
                    <Badge
                      className={
                        kycStatus === "verified"
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                          : kycStatus === "rejected"
                            ? "bg-rose-50 text-rose-700 ring-rose-600/20"
                            : "bg-amber-50 text-amber-700 ring-amber-600/20"
                      }
                      dot={
                        kycStatus === "verified"
                          ? "bg-emerald-500"
                          : kycStatus === "rejected"
                            ? "bg-rose-500"
                            : "bg-amber-500"
                      }
                    >
                      {kycStatus === "verified" ? "Verified" : kycStatus === "rejected" ? "Rejected" : "Pending"}
                    </Badge>
                  </div>
                }
              />
              {kycStatus === "verified" && !editingKyc ? (
                <div className="divide-y divide-line-soft">
                  <dl className="grid grid-cols-1 gap-px bg-line-soft sm:grid-cols-3">
                    <div className="bg-white px-5 py-3.5">
                      <dt className="text-[12px] text-slate-500">Phone</dt>
                      <dd className="mt-0.5 text-[13px] font-medium text-slate-900">{user.kyc_phone || "—"}</dd>
                    </div>
                    <div className="bg-white px-5 py-3.5">
                      <dt className="text-[12px] text-slate-500">NID / ID</dt>
                      <dd className="mt-0.5 font-mono text-[13px] font-medium text-slate-900">{user.kyc_nid || "—"}</dd>
                    </div>
                    <div className="bg-white px-5 py-3.5">
                      <dt className="text-[12px] text-slate-500">Business</dt>
                      <dd className="mt-0.5 text-[13px] font-medium text-slate-900">{user.kyc_business || "—"}</dd>
                    </div>
                  </dl>
                  <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                    <div className="flex items-center gap-3 rounded-lg border border-line-soft bg-sunken/30 p-2.5">
                      {user.kyc_photo ? (
                        <button
                          type="button"
                          onClick={() => setPreviewImg({ title: "Photo / Selfie", src: user.kyc_photo! })}
                          className="shrink-0 cursor-pointer"
                          title="Click to enlarge"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={user.kyc_photo} alt="Your photo" className="h-12 w-12 rounded-lg border border-line object-cover transition-transform hover:scale-105" />
                        </button>
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                          <Icon.User width={17} height={17} />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-[12px] font-medium text-slate-700">Photo / Selfie</p>
                        <p className="text-[11.5px] text-slate-400">
                          {user.kyc_photo ? "Uploaded · click to view" : "Not uploaded"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 rounded-lg border border-line-soft bg-sunken/30 p-2.5">
                      {user.kyc_document && (user.kyc_document.startsWith("data:image") || /\.(png|jpe?g|webp|gif|svg)$/i.test(user.kyc_document)) ? (
                        <button
                          type="button"
                          onClick={() => setPreviewImg({ title: "KYC Document", src: user.kyc_document! })}
                          className="shrink-0 cursor-pointer"
                          title="Click to enlarge"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={user.kyc_document} alt="KYC document" className="h-12 w-12 rounded-lg border border-line object-cover transition-transform hover:scale-105" />
                        </button>
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                          <Icon.Shield width={17} height={17} />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-[12px] font-medium text-slate-700">KYC Document</p>
                        <p className="text-[11.5px] text-slate-400">
                          {user.kyc_document
                            ? user.kyc_document.startsWith("data:application/pdf")
                              ? "PDF uploaded"
                              : "Uploaded · click to view"
                            : "Not uploaded"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleKycSubmit} className="space-y-3 p-5">
                  {user.kyc_note && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700">
                      <span className="font-semibold">Admin note:</span> {user.kyc_note}
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="Phone / WhatsApp" required>
                      <Input required value={kycPhone} onChange={(e) => setKycPhone(e.target.value)} placeholder="017XXXXXXXX" />
                    </Field>
                    <Field label="NID / Passport / Trade ID" required>
                      <Input required value={kycNid} onChange={(e) => setKycNid(e.target.value)} placeholder="1234567890" />
                    </Field>
                  </div>
                  <Field label="Business / Shop name" hint="optional">
                    <Input value={kycBusiness} onChange={(e) => setKycBusiness(e.target.value)} placeholder="Acme Enterprise" />
                  </Field>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <span className="mb-1.5 block text-[12px] font-medium text-slate-700">Your Photo / Selfie (auto-optimized)</span>
                      <div className="flex items-center gap-3 rounded-lg border border-line bg-sunken/30 p-2.5">
                        {kycPhoto ? (
                          <button
                            type="button"
                            onClick={() => setPreviewImg({ title: "Your Photo / Selfie", src: kycPhoto })}
                            className="shrink-0 cursor-pointer"
                            title="Click to preview"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={kycPhoto} alt="Your photo" className="h-12 w-12 rounded-lg border border-line object-cover transition-transform hover:scale-105" />
                          </button>
                        ) : (
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                            <Icon.User width={18} height={18} />
                          </span>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12px] font-medium text-slate-700 hover:bg-slate-50">
                            <Icon.Plus width={14} height={14} />
                            {kycPhoto ? "Change photo" : "Upload photo"}
                            <input type="file" accept="image/*" className="hidden" onChange={(e) => { void handleImageUpload(setKycPhoto, e.target.files?.[0]); e.target.value = ""; }} />
                          </label>
                          {kycPhoto && (
                            <button type="button" onClick={() => setKycPhoto("")} className="cursor-pointer text-[12px] text-rose-600 hover:underline">
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div>
                      <span className="mb-1.5 block text-[12px] font-medium text-slate-700">KYC Document (NID / License, auto-optimized)</span>
                      <div className="flex items-center gap-3 rounded-lg border border-line bg-sunken/30 p-2.5">
                        {kycDocument && (kycDocument.startsWith("data:image") || /\.(png|jpe?g|webp|gif|svg)$/i.test(kycDocument)) ? (
                          <button
                            type="button"
                            onClick={() => setPreviewImg({ title: "KYC Document", src: kycDocument })}
                            className="shrink-0 cursor-pointer"
                            title="Click to preview"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={kycDocument} alt="KYC document" className="h-12 w-12 rounded-lg border border-line object-cover transition-transform hover:scale-105" />
                          </button>
                        ) : (
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                            <Icon.Shield width={18} height={18} />
                          </span>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12px] font-medium text-slate-700 hover:bg-slate-50">
                            <Icon.Plus width={14} height={14} />
                            {kycDocument ? "Change document" : "Upload document"}
                            <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => { void handleImageUpload(setKycDocument, e.target.files?.[0], true); e.target.value = ""; }} />
                          </label>
                          {kycDocument && (
                            <button type="button" onClick={() => setKycDocument("")} className="cursor-pointer text-[12px] text-rose-600 hover:underline">
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="submit" variant="primary" loading={savingKyc}>
                      {kycStatus === "rejected" ? "Resubmit KYC for approval" : "Submit KYC & files"}
                    </Button>
                    {kycStatus === "verified" && editingKyc && (
                      <Button type="button" variant="ghost" onClick={() => setEditingKyc(false)}>
                        Cancel
                      </Button>
                    )}
                  </div>
                </form>
              )}
            </Card>
          )}
        </div>

        {/* ------------------------------------------------ Side rail */}
        <div className="space-y-6">
          <Card>
            <CardHeader title="Change password" subtitle="Keep your account secure" />
            <form onSubmit={handlePasswordChange} className="space-y-3 p-4">
              <Field label="Current password" required>
                <Input
                  type={showPass ? "text" : "password"}
                  required
                  value={curPass}
                  onChange={(e) => setCurPass(e.target.value)}
                  placeholder="••••••••"
                />
              </Field>
              <Field label="New password" hint="min 6 chars" required>
                <Input
                  type={showPass ? "text" : "password"}
                  required
                  minLength={6}
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="••••••••"
                />
              </Field>
              <Field label="Confirm new password" required>
                <Input
                  type={showPass ? "text" : "password"}
                  required
                  minLength={6}
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder="••••••••"
                />
              </Field>
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="cursor-pointer text-[12px] font-medium text-slate-500 hover:text-slate-800"
                >
                  {showPass ? "Hide passwords" : "Show passwords"}
                </button>
                <Button type="submit" variant="primary" size="sm" loading={savingPassword}>
                  Update password
                </Button>
              </div>
            </form>
          </Card>

          <Card>
            <CardHeader title="Session" />
            <div className="space-y-3 p-5">
              <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                <Icon.Key width={16} height={16} className="shrink-0 text-emerald-600" />
                <p className="text-[12.5px] text-emerald-800">
                  Signed in with a JWT bearer token.
                </p>
              </div>
              <p className="text-[12.5px] leading-5 text-slate-500">
                The token is checked against your account status on every request —
                disabling the account ends access immediately.
              </p>
              <Button
                variant="danger"
                className="w-full"
                icon={<Icon.Logout width={16} height={16} />}
                onClick={() => dispatch(logout())}
              >
                Sign out of this device
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader title="Notifications" subtitle={`${noticeCount} stored locally`} />
            <div className="space-y-3 p-5">
              <p className="text-[12.5px] leading-5 text-slate-500">
                Account and permission changes you make are recorded in the bell
                menu and kept in this browser.
              </p>
              <Button
                className="w-full"
                disabled={noticeCount === 0}
                onClick={() => dispatch(clearNotices())}
              >
                Clear notification history
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={previewImg !== null}
        onClose={() => setPreviewImg(null)}
        maxWidth="max-w-xl"
        title={previewImg?.title ?? "Preview"}
      >
        {previewImg && (
          <div className="flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewImg.src}
              alt={previewImg.title}
              className="max-h-[70vh] w-auto rounded-xl border border-line object-contain"
            />
          </div>
        )}
      </Modal>
    </>
  );
}
