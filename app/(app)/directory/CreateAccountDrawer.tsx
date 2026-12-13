"use client";

import { useState } from "react";
import { useAppDispatch } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import { useCreateUserMutation, useGetUsersQuery } from "@/store/apiSlice";
import type { User, UserRole } from "@/store/authSlice";
import { Drawer } from "@/components/ui/Drawer";
import { Badge, Button, Field, Input, Select } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icons";
import { cn, roleStyle } from "@/lib/cn";

const ASSIGNABLE: UserRole[] = ["merchant", "partner", "agent", "admin"];

function randomPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 10; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function CreateAccountDrawer({
  open,
  onClose,
  currentUser,
  defaultRole,
  lockRole = false,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  currentUser: User;
  defaultRole?: UserRole;
  lockRole?: boolean;
  onCreated?: (user: User) => void;
}) {
  const dispatch = useAppDispatch();
  const isPartner = currentUser.role === "partner";
  const roleLocked = isPartner || (lockRole && Boolean(defaultRole));

  const [createUser, { isLoading }] = useCreateUserMutation();
  const { data: partnersData } = useGetUsersQuery(
    { role: "partner" },
    { skip: currentUser.role !== "admin" }
  );
  const partners = partnersData?.users ?? [];

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("password123");
  const [role, setRole] = useState<UserRole>(isPartner ? "agent" : defaultRole ?? "partner");
  const [partnerId, setPartnerId] = useState("");

  // Business & contact details
  const [kycBusiness, setKycBusiness] = useState("");
  const [kycPhone, setKycPhone] = useState("");
  const [kycNid, setKycNid] = useState("");
  const [redirectUrl, setRedirectUrl] = useState("");

  // Limits & initial status (admin/staff only)
  const [creditLimit, setCreditLimit] = useState("");
  const [kycStatus, setKycStatus] = useState<"verified" | "pending">("verified");
  const [isActive, setIsActive] = useState(true);

  const [error, setError] = useState<string | null>(null);

  // Clear the form each time the drawer is opened. Done during render rather
  // than in an effect so the blank fields are painted in the same commit as
  // the opening animation, with no flash of the previous entry.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setName("");
      setEmail("");
      setPassword("password123");
      setRole(isPartner ? "agent" : defaultRole ?? "partner");
      setPartnerId("");
      setKycBusiness("");
      setKycPhone("");
      setKycNid("");
      setRedirectUrl("");
      setCreditLimit("");
      setKycStatus("verified");
      setIsActive(true);
      setError(null);
    }
  }

  const activeRole: UserRole = isPartner
    ? "agent"
    : roleLocked && defaultRole
      ? defaultRole
      : role;
  const needsPartner = !isPartner && activeRole === "agent";
  const isMerchant = activeRole === "merchant";

  const roleLabel = roleStyle(activeRole).label;
  const title = isPartner
    ? "Add an agent"
    : roleLocked
      ? `Create ${roleLabel.toLowerCase()}`
      : "Create account";
  const subtitle = isPartner
    ? "New agents are attached to your partner account automatically."
    : roleLocked && isMerchant
      ? "Set up merchant credentials, business details, checkout redirect, and limits."
      : roleLocked
        ? `Configure ${roleLabel.toLowerCase()} credentials, contact info, limits, and status.`
        : "The role you pick decides which permissions the account inherits.";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (needsPartner && !partnerId) {
      setError("Select the partner this agent belongs to.");
      return;
    }

    const parsedCredit = creditLimit.trim() === "" ? undefined : Number(creditLimit);
    if (parsedCredit !== undefined && (Number.isNaN(parsedCredit) || parsedCredit < 0)) {
      setError("Credit limit must be 0 or greater.");
      return;
    }

    try {
      const res = await createUser({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        role: activeRole,
        partner_id: isPartner
          ? currentUser.id
          : needsPartner
            ? Number(partnerId)
            : null,
        kyc_business: kycBusiness.trim() || undefined,
        kyc_phone: kycPhone.trim() || undefined,
        kyc_nid: kycNid.trim() || undefined,
        redirect_url: isMerchant ? redirectUrl.trim() || undefined : undefined,
        ...(!isPartner && {
          kyc_status: kycStatus,
          is_active: isActive,
          credit_limit: parsedCredit,
        }),
      }).unwrap();

      dispatch(
        pushToast({
          tone: "success",
          title: `${roleLabel} created`,
          body: `${res.user.name} can now sign in as ${roleLabel.toLowerCase()}.`,
        })
      );
      dispatch(
        notify({
          tone: "success",
          title: `New ${roleLabel.toLowerCase()} account`,
          body: `${res.user.name} (${res.user.email}) was added to the directory.`,
        })
      );
      onCreated?.(res.user);
      onClose();
    } catch (err: unknown) {
      const e = err as { data?: { error?: string }; status?: number | string };
      setError(
        e?.data?.error ??
          (e?.status === "FETCH_ERROR"
            ? "Cannot reach the gateway API."
            : "Could not create this account.")
      );
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      footer={
        <div className="flex gap-2.5">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            className="flex-1"
            loading={isLoading}
            onClick={submit}
            type="submit"
          >
            {isPartner
              ? "Create agent"
              : roleLocked
                ? `Create ${roleLabel.toLowerCase()}`
                : "Create account"}
          </Button>
        </div>
      }
    >
      <form onSubmit={submit} className="space-y-5">
        {roleLocked && !isPartner && (
          <div className="flex items-center justify-between rounded-xl border border-line-soft bg-sunken/70 px-3.5 py-2.5">
            <span className="text-[12px] font-medium text-slate-500">Account type</span>
            <Badge
              className={roleStyle(activeRole).badge}
              dot={roleStyle(activeRole).dot}
            >
              {roleLabel}
            </Badge>
          </div>
        )}

        {/* Account & Credentials */}
        <div className="space-y-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400">
            Account &amp; credentials
          </p>

          <Field label={isMerchant ? "Contact / Owner name" : "Full name"} required>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isMerchant ? "e.g. Rahim Uddin" : "Jane Cooper"}
            />
          </Field>

          <Field label="Email address" required>
            <Input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={isMerchant ? "billing@acme.com" : "jane@gateway.local"}
            />
          </Field>

          <Field label="Temporary password" hint="Minimum 6 characters" required>
            <div className="flex gap-2">
              <Input
                type="text"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-9.5 shrink-0 px-3"
                onClick={() => setPassword(randomPassword())}
              >
                Generate
              </Button>
            </div>
          </Field>
        </div>

        {!roleLocked && (
          <Field label="Role" required>
            <div className="grid grid-cols-2 gap-2">
              {ASSIGNABLE.map((r) => {
                const s = roleStyle(r);
                const active = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-left transition-all duration-150",
                      active
                        ? "border-brand-300 bg-brand-50 shadow-ring"
                        : "border-line bg-white hover:border-slate-300 hover:bg-slate-50"
                    )}
                  >
                    <span className={cn("h-2 w-2 shrink-0 rounded-full", s.dot)} />
                    <span className="text-[13px] font-medium text-slate-800">
                      {s.label}
                    </span>
                    {active && (
                      <Icon.Check
                        width={14}
                        height={14}
                        className="ml-auto text-brand-600"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </Field>
        )}

        {needsPartner && (
          <Field
            label="Parent partner"
            hint={partners.length ? undefined : "No partners yet"}
            required
          >
            <Select
              required
              value={partnerId}
              onChange={(e) => setPartnerId(e.target.value)}
            >
              <option value="">Select a partner…</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.agent_count} agent(s)
                </option>
              ))}
            </Select>
          </Field>
        )}

        {/* Business & Contact */}
        <div className="space-y-3.5 border-t border-line-soft pt-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400">
            Business &amp; contact
          </p>

          <Field label="Business / Brand name" hint="optional">
            <Input
              value={kycBusiness}
              onChange={(e) => setKycBusiness(e.target.value)}
              placeholder={isMerchant ? "e.g. Acme Commerce Ltd." : "Company or shop name"}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone number" hint="optional">
              <Input
                type="tel"
                value={kycPhone}
                onChange={(e) => setKycPhone(e.target.value)}
                placeholder="017XXXXXXXX"
              />
            </Field>

            <Field label="NID / Trade license" hint="optional">
              <Input
                value={kycNid}
                onChange={(e) => setKycNid(e.target.value)}
                placeholder="ID or reg. no"
              />
            </Field>
          </div>

          {isMerchant && (
            <Field
              label="Checkout redirect URL"
              hint="optional · post-payment return URL"
            >
              <Input
                type="url"
                value={redirectUrl}
                onChange={(e) => setRedirectUrl(e.target.value)}
                placeholder="https://merchant.example.com/callback"
              />
            </Field>
          )}
        </div>

        {/* Limits & Status (Admin / Staff) */}
        {!isPartner && (
          <div className="space-y-3.5 border-t border-line-soft pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400">
              Limits &amp; status
            </p>

            <Field label="Credit limit (BDT)" hint="optional · default 0">
              <Input
                type="number"
                min={0}
                step="0.01"
                value={creditLimit}
                onChange={(e) => setCreditLimit(e.target.value)}
                placeholder="0.00"
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="KYC status">
                <Select
                  value={kycStatus}
                  onChange={(e) => setKycStatus(e.target.value as "verified" | "pending")}
                >
                  <option value="verified">Verified</option>
                  <option value="pending">Pending review</option>
                </Select>
              </Field>

              <Field label="Account status">
                <Select
                  value={isActive ? "active" : "disabled"}
                  onChange={(e) => setIsActive(e.target.value === "active")}
                >
                  <option value="active">Active</option>
                  <option value="disabled">Disabled</option>
                </Select>
              </Field>
            </div>
          </div>
        )}

        {isPartner && (
          <div className="flex items-start gap-2.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2.5">
            <Icon.Info width={16} height={16} className="mt-px shrink-0 text-sky-600" />
            <p className="text-[12.5px] leading-5 text-sky-800">
              This agent will be linked to{" "}
              <span className="font-medium">{currentUser.name}</span> (#
              {currentUser.id}).
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5"
          >
            <Icon.Alert width={16} height={16} className="mt-px shrink-0 text-rose-500" />
            <p className="text-[12.5px] leading-5 text-rose-700">{error}</p>
          </div>
        )}

        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Drawer>
  );
}
