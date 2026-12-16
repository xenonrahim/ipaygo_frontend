"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import { type KYCStatus, type User } from "@/store/authSlice";
import { useGetUsersQuery, useReviewKYCMutation } from "@/store/apiSlice";
import { Drawer } from "@/components/ui/Drawer";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Icon } from "@/components/ui/Icons";
import { ImageLightbox } from "@/components/ui/ImageLightbox";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { Pagination, usePagination } from "@/components/ui/Pagination";
import { cn, formatDate, profilePath, roleStyle } from "@/lib/cn";

type KycTab = "pending" | "rejected" | "verified" | "all";

const KYC_BADGE: Record<KYCStatus, { label: string; cls: string; dot: string }> = {
  pending: { label: "Pending", cls: "bg-amber-50 text-amber-700 ring-amber-600/20", dot: "bg-amber-500" },
  verified: { label: "Verified", cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20", dot: "bg-emerald-500" },
  rejected: { label: "Rejected", cls: "bg-rose-50 text-rose-700 ring-rose-600/20", dot: "bg-rose-500" },
};

export default function KycVerificationPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user } = usePermissions();
  const isAdmin = user?.role === "admin";

  const { data, isLoading } = useGetUsersQuery({ role: "gateway" }, { skip: !isAdmin });
  const { data: partnersData } = useGetUsersQuery({ role: "partner" }, { skip: !isAdmin });
  const [reviewKYC, { isLoading: reviewing }] = useReviewKYCMutation();

  const [tab, setTab] = useState<KycTab>("pending");
  const [roleF, setRoleF] = useState("");
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<User | null>(null);
  const [previewImage, setPreviewImage] = useState<{ src: string; alt: string } | null>(null);
  const [note, setNote] = useState("");
  const [partnerId, setPartnerId] = useState("");
  const [confirmAction, setConfirmAction] = useState<"verified" | "rejected" | null>(null);

  const all = useMemo(() => data?.users ?? [], [data]);
  const partners = useMemo(
    () => (partnersData?.users ?? []).filter((p) => p.is_active),
    [partnersData]
  );

  const pendingCount = all.filter((u) => (u.kyc_status ?? "verified") === "pending").length;
  const verifiedCount = all.filter((u) => (u.kyc_status ?? "verified") === "verified").length;
  const rejectedCount = all.filter((u) => u.kyc_status === "rejected").length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((u) => {
      const st = u.kyc_status ?? "verified";
      if (tab !== "all" && st !== tab) return false;
      if (roleF && u.role !== roleF) return false;
      if (
        q &&
        !u.name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q) &&
        !(u.kyc_phone ?? "").toLowerCase().includes(q) &&
        !(u.kyc_nid ?? "").toLowerCase().includes(q) &&
        !(u.kyc_business ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [all, tab, roleF, query]);

  const pg = usePagination(filtered, 10);

  if (!user) return null;

  const openReview = (u: User) => {
    setTarget(u);
    setNote(u.kyc_note ?? "");
    setPartnerId(u.partner_id ? String(u.partner_id) : "");
  };

  const submitReview = async (status: "verified" | "rejected") => {
    if (!target) return;
    if (status === "rejected" && !note.trim()) {
      dispatch(pushToast({ tone: "warning", title: "Reason required", body: "Please add a rejection note so the user knows what to fix." }));
      return;
    }
    try {
      await reviewKYC({
        id: target.id,
        status,
        note: note.trim(),
        partner_id: target.role === "agent" && partnerId ? Number(partnerId) : undefined,
      }).unwrap();
      dispatch(
        pushToast({
          tone: status === "verified" ? "success" : "warning",
          title: status === "verified" ? "KYC verified" : "KYC rejected",
          body: `${target.name} has been ${status}.`,
        })
      );
      dispatch(
        notify({
          tone: status === "verified" ? "success" : "warning",
          title: `KYC ${status}: ${target.name}`,
        })
      );
      setTarget(null);
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Review failed", body: e?.data?.error ?? "Rejected." }));
    }
  };

  return (
    <>
      <PageHeader
        title="KYC Verification"
        description="Review self-registered Merchant, Partner, and Agent accounts before allowing transactions."
        icon={<Icon.Shield width={20} height={20} />}
      />

      <Card className="mb-3 grid grid-cols-2 divide-y divide-line-soft sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="px-3.5 py-2.5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="mt-1.5 h-5 w-12" />
              </div>
            ))
          : [
              { label: "Pending KYC", value: String(pendingCount), hint: "awaiting admin", icon: <Icon.Alert width={14} height={14} />, tone: "bg-amber-50 text-amber-600" },
              { label: "Verified", value: String(verifiedCount), hint: "approved accounts", icon: <Icon.Check width={14} height={14} />, tone: "bg-emerald-50 text-emerald-600" },
              { label: "Rejected", value: String(rejectedCount), hint: "needs resubmission", icon: <Icon.X width={14} height={14} />, tone: "bg-rose-50 text-rose-600" },
              { label: "Total gateway", value: String(all.length), hint: "merchants · partners · agents", icon: <Icon.Users width={14} height={14} />, tone: "bg-brand-50 text-brand-600" },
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

      <Card>
        <div className="flex flex-col gap-2.5 border-b border-line-soft px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="h-scroll flex min-w-0 flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap rounded-lg bg-sunken p-1">
            {(
              [
                { value: "pending", label: `Pending (${pendingCount})` },
                { value: "rejected", label: `Rejected (${rejectedCount})` },
                { value: "verified", label: `Verified (${verifiedCount})` },
                { value: "all", label: "All" },
              ] as const
            ).map((t) => (
              <button
                key={t.value}
                onClick={() => setTab(t.value)}
                className={cn(
                  "shrink-0 cursor-pointer rounded-md px-3 py-1.5 text-[12px] font-medium transition-all",
                  tab === t.value ? "bg-white text-slate-900 shadow-card" : "text-slate-500 hover:text-slate-800"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:flex sm:items-center lg:justify-end">
            <Select value={roleF} onChange={(e) => setRoleF(e.target.value)} className="w-full sm:w-[140px]">
              <option value="">All roles</option>
              <option value="merchant">Merchants</option>
              <option value="partner">Partners</option>
              <option value="agent">Agents</option>
            </Select>
            <div className="relative w-full sm:w-[220px]">
              <Icon.Search width={15} height={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, phone, NID…"
                className="h-9.5 w-full rounded-lg border border-line bg-white pl-8 pr-3 text-[12.5px] text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
              />
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Icon.Shield width={20} height={20} />}
            title={tab === "pending" ? "No pending KYC requests" : "No matching accounts"}
            body={tab === "pending" ? "All submitted accounts have been reviewed." : "Try a different filter or search query."}
          />
        ) : (
          <div className="h-scroll overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-4 py-2.5">Account</th>
                  <th className="px-3 py-2.5">Role</th>
                  <th className="px-3 py-2.5">Phone &amp; NID</th>
                  <th className="px-3 py-2.5">Business</th>
                  <th className="px-3 py-2.5">KYC Status</th>
                  <th className="px-3 py-2.5">Submitted</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {pg.slice.map((u) => {
                  const rs = roleStyle(u.role);
                  const st = u.kyc_status ?? "verified";
                  const kb = KYC_BADGE[st];
                  return (
                    <tr key={u.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-4 py-2.5">
                        <button onClick={() => router.push(profilePath(u))} className="flex cursor-pointer items-center gap-2.5 text-left">
                          <Avatar name={u.name} size="sm" color={rs.avatar} />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-slate-900 hover:text-brand-700">{u.name}</p>
                            <p className="truncate text-[11.5px] text-slate-500">{u.email}</p>
                          </div>
                        </button>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge className={rs.badge} dot={rs.dot}>{rs.label}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-[12px]">
                        <p className="font-medium text-slate-800">{u.kyc_phone || "—"}</p>
                        <p className="font-mono text-[11px] text-slate-500">{u.kyc_nid ? `ID: ${u.kyc_nid}` : "No NID"}</p>
                      </td>
                      <td className="px-3 py-2.5 text-[12.5px] text-slate-600">{u.kyc_business || "—"}</td>
                      <td className="px-3 py-2.5">
                        <Badge className={kb.cls} dot={kb.dot}>{kb.label}</Badge>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-[12px] text-slate-500">
                        {formatDate(u.kyc_submitted_at ?? u.created_at)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button size="sm" variant={st === "pending" ? "primary" : "secondary"} onClick={() => openReview(u)}>
                          {st === "pending" ? "Review KYC" : "Details"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination {...pg} onChange={pg.setPage} unit="accounts" />
      </Card>

      <Drawer
        open={target !== null}
        onClose={() => setTarget(null)}
        title={target ? `KYC Review — ${target.name}` : "KYC Review"}
        subtitle={target ? `${roleStyle(target.role).label} · ${target.email}` : undefined}
      >
        {target && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-sunken/40 p-3.5 text-[12.5px]">
              <div>
                <p className="text-[11px] text-slate-400">Phone</p>
                <p className="font-semibold text-slate-900">{target.kyc_phone || "—"}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">NID / ID</p>
                <p className="font-mono font-semibold text-slate-900">{target.kyc_nid || "—"}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Business / Shop</p>
                <p className="font-medium text-slate-900">{target.kyc_business || "—"}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Current status</p>
                <Badge className={KYC_BADGE[target.kyc_status ?? "verified"].cls} dot={KYC_BADGE[target.kyc_status ?? "verified"].dot}>
                  {KYC_BADGE[target.kyc_status ?? "verified"].label}
                </Badge>
              </div>
            </div>

            {(target.kyc_photo || target.kyc_document) && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {target.kyc_photo && (
                  <div>
                    <p className="mb-1.5 text-[12px] font-medium text-slate-700">User Photo / Selfie</p>
                    <button
                      type="button"
                      onClick={() => setPreviewImage({ src: target.kyc_photo!, alt: "User Photo / Selfie" })}
                      className="block w-full cursor-zoom-in overflow-hidden rounded-xl border border-line bg-sunken/30 p-2"
                      title="Click to view full size"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={target.kyc_photo}
                        alt="User selfie"
                        className="h-44 w-full object-contain"
                      />
                    </button>
                  </div>
                )}
                {target.kyc_document && (
                  <div>
                    <p className="mb-1.5 text-[12px] font-medium text-slate-700">KYC Document</p>
                    {target.kyc_document.startsWith("data:image") || /\.(png|jpe?g|webp|gif|svg)$/i.test(target.kyc_document) ? (
                      <button
                        type="button"
                        onClick={() => setPreviewImage({ src: target.kyc_document!, alt: "KYC Document" })}
                        className="block w-full cursor-zoom-in overflow-hidden rounded-xl border border-line bg-sunken/30 p-2"
                        title="Click to view full size"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={target.kyc_document}
                          alt="KYC document"
                          className="h-44 w-full object-contain"
                        />
                      </button>
                    ) : (
                      <a
                        href={target.kyc_document}
                        target="_blank"
                        rel="noreferrer"
                        className="block truncate rounded-lg border border-line bg-sunken/40 px-3 py-2 text-[12.5px] text-brand-600 underline"
                      >
                        {target.kyc_document}
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}

            {target.role === "agent" && (
              <Field label="Assigned Partner" hint="required for agent operations" required>
                <Select value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
                  <option value="">Select partner…</option>
                  {partners.map((p) => (
                    <option key={p.id} value={String(p.id)}>{p.name}</option>
                  ))}
                </Select>
              </Field>
            )}

            <Field label="Admin review note" hint="required if rejecting">
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. NID verified / Document blurry, please re-upload"
              />
            </Field>

            <div className="flex gap-2 pt-2">
              <Button
                variant="primary"
                loading={reviewing}
                onClick={() => setConfirmAction("verified")}
                className="flex-1"
              >
                Verify &amp; Approve
              </Button>
              <Button
                variant="danger"
                loading={reviewing}
                onClick={() => {
                  if (!note.trim()) {
                    dispatch(pushToast({ tone: "warning", title: "Reason required", body: "Please add a rejection note so the user knows what to fix." }));
                    return;
                  }
                  setConfirmAction("rejected");
                }}
                className="flex-1"
              >
                Reject KYC
              </Button>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmModal
        open={confirmAction !== null && target !== null}
        onClose={() => setConfirmAction(null)}
        title={confirmAction === "verified" ? "Verify & Approve KYC" : "Reject KYC"}
        description={
          target
            ? confirmAction === "verified"
              ? `Approve KYC verification for ${target.name} (${roleStyle(target.role).label})?`
              : `Reject KYC verification for ${target.name}? Note: "${note.trim()}"`
            : ""
        }
        confirmLabel={confirmAction === "verified" ? "Confirm approve" : "Confirm reject"}
        tone={confirmAction === "verified" ? "primary" : "danger"}
        loading={reviewing}
        onConfirm={async () => {
          if (!confirmAction) return;
          const action = confirmAction;
          setConfirmAction(null);
          await submitReview(action);
        }}
      />
      <ImageLightbox
        src={previewImage?.src ?? null}
        alt={previewImage?.alt}
        onClose={() => setPreviewImage(null)}
      />
    </>
  );
}
