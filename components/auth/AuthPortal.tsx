"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  useForgotPasswordMutation,
  useGetClientIPInfoQuery,
  useGetPublicPartnersQuery,
  useLoginMutation,
  useRegisterMutation,
  useResetPasswordMutation,
} from "@/store/apiSlice";
import { useBrand } from "@/lib/useBrand";
import { setCredentials } from "@/store/authSlice";
import { notify, pushToast } from "@/store/uiSlice";
import { Icon, Logo } from "@/components/ui/Icons";
import { SecurityCaptcha } from "@/components/auth/SecurityCaptcha";
import { Modal } from "@/components/ui/Modal";
import { Button, Field, Input, Select } from "@/components/ui/primitives";
import { cn, roleStyle } from "@/lib/cn";
import { optimizeFileToDataUrl } from "@/lib/image";

export type AuthPortalType = "admin" | "merchant" | "agent";
export type AuthPortalMode = "login" | "register";

interface AuthPortalProps {
  portal: AuthPortalType;
  initialMode?: AuthPortalMode;
}

const HIGHLIGHTS = [
  { icon: Icon.Shield, title: "Granular RBAC", body: "Permissions resolved per role, enforced on every request." },
  { icon: Icon.Hierarchy, title: "Partner hierarchy", body: "Partners own their agents — scoped reads and writes." },
  { icon: Icon.Key, title: "JWT sessions", body: "Signed tokens checked against live account status." },
];

const PORTAL_COPY: Record<
  AuthPortalType,
  {
    loginTitle: string;
    loginSubtitle: string;
    registerTitle: string;
    registerSubtitle: string;
    loginHref: string;
    signupHref: string;
  }
> = {
  admin: {
    loginTitle: "Admin Sign in",
    loginSubtitle: "Sign in to the gateway administration console.",
    registerTitle: "",
    registerSubtitle: "",
    loginHref: "/admin/login",
    signupHref: "/admin/login",
  },
  merchant: {
    loginTitle: "Merchant Sign in",
    loginSubtitle: "Access your merchant workspace, API keys, and settlements.",
    registerTitle: "Merchant Registration & KYC",
    registerSubtitle: "Create your Merchant account. Admin verification is required before transacting.",
    loginHref: "/merchant/login",
    signupHref: "/merchant/signup",
  },
  agent: {
    loginTitle: "Partner & Agent Sign in",
    loginSubtitle: "Access your partner or agent operations workspace.",
    registerTitle: "Partner & Agent Registration",
    registerSubtitle: "Create a Partner or Agent account. Admin verification is required before transacting.",
    loginHref: "/agent/login",
    signupHref: "/agent/signup",
  },
};

function getSafeRedirectTarget(): string {
  if (typeof window === "undefined") return "/overview";
  const next = new URLSearchParams(window.location.search).get("next");
  if (
    next &&
    next.startsWith("/") &&
    !next.startsWith("//") &&
    !next.startsWith("/login") &&
    !next.startsWith("/admin/login") &&
    !next.startsWith("/merchant/") &&
    !next.startsWith("/agent/")
  ) {
    return next;
  }
  return "/overview";
}

export function AuthPortal({ portal, initialMode = "login" }: AuthPortalProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { token, hydrated } = useAppSelector((s) => s.auth);
  const [login, { isLoading: signingIn }] = useLoginMutation();
  const [registerAccount, { isLoading: registering }] = useRegisterMutation();
  const [forgotPassword, { isLoading: sendingReset }] = useForgotPasswordMutation();
  const [resetPassword, { isLoading: resettingPassword }] = useResetPasswordMutation();

  const allowSignup = portal !== "admin";
  const mode: AuthPortalMode = allowSignup ? initialMode : "login";
  const copy = PORTAL_COPY[portal];

  // Forgot / Reset password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<"email" | "reset">("email");
  const [forgotEmail, setForgotEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [devResetCode, setDevResetCode] = useState("");
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [resetNewPass, setResetNewPass] = useState("");
  const [showResetPass, setShowResetPass] = useState(false);
  const [forgotErr, setForgotErr] = useState<string | null>(null);

  const { data: partnersData } = useGetPublicPartnersQuery(undefined, {
    skip: mode !== "register" || portal !== "agent",
  });
  const partners = partnersData?.partners ?? [];

  const { data: ipInfo, isLoading: loadingIP } = useGetClientIPInfoQuery(undefined, {
    skip: mode !== "login",
  });
  const ipLocation = [ipInfo?.city, ipInfo?.region, ipInfo?.country || ipInfo?.country_code]
    .filter(Boolean)
    .join(", ");

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Register + KYC state
  const [regRole, setRegRole] = useState<"merchant" | "partner" | "agent">(
    portal === "merchant" ? "merchant" : "agent"
  );
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regPartnerId, setRegPartnerId] = useState("");
  const [kycPhone, setKycPhone] = useState("");
  const [kycNid, setKycNid] = useState("");
  const [kycBusiness, setKycBusiness] = useState("");
  const [kycPhoto, setKycPhoto] = useState("");
  const [kycDocument, setKycDocument] = useState("");
  const [captchaId, setCaptchaId] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaRefreshKey, setCaptchaRefreshKey] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const { brand, isLoading: brandLoading } = useBrand();
  const isLoading = signingIn || registering;

  useEffect(() => {
    if (hydrated && token) router.replace(getSafeRedirectTarget());
  }, [hydrated, token, router]);

  const handleImageUpload = async (setter: (v: string) => void, file?: File | null) => {
    if (!file) return;
    setError(null);
    try {
      const res = await optimizeFileToDataUrl(file);
      setter(res.dataUrl);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not process image.");
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const effectiveRole = portal === "merchant" ? "merchant" : regRole;
    if (!captchaId || !captchaAnswer.trim()) {
      setError("Please solve the security check before submitting.");
      return;
    }
    try {
      const res = await registerAccount({
        name: regName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        role: effectiveRole,
        partner_id: effectiveRole === "agent" && regPartnerId ? Number(regPartnerId) : null,
        kyc_phone: kycPhone.trim(),
        kyc_nid: kycNid.trim(),
        kyc_business: kycBusiness.trim(),
        kyc_photo: kycPhoto,
        kyc_document: kycDocument,
        captcha_id: captchaId,
        captcha_answer: captchaAnswer.trim(),
      }).unwrap();
      dispatch(setCredentials(res));
      dispatch(
        notify({
          tone: "warning",
          title: "Account created · KYC Pending",
          body: "Your account is awaiting admin KYC verification.",
        })
      );
      dispatch(
        pushToast({
          tone: "info",
          title: "Account created!",
          body: "Waiting for admin KYC verification before transacting.",
        })
      );
      router.replace(getSafeRedirectTarget());
    } catch (err: unknown) {
      const er = err as { data?: { error?: string }; status?: number | string };
      setError(
        er?.data?.error ??
          (er?.status === "FETCH_ERROR"
            ? "Cannot reach the gateway API. Is the backend running on port 8081?"
            : "Registration failed. Check your details and try again.")
      );
      setCaptchaRefreshKey((k) => k + 1);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await login({ email: email.trim(), password }).unwrap();
      const role = res.user.role;
      const allowed =
        portal === "admin"
          ? role === "admin"
          : portal === "merchant"
            ? role === "merchant"
            : role === "partner" || role === "agent";
      if (!allowed) {
        const msg =
          portal === "admin"
            ? "Access denied: Only Admin accounts can sign in here."
            : portal === "merchant"
              ? "Access denied: Only Merchant accounts can sign in here."
              : "Access denied: Only Partner & Agent accounts can sign in here.";
        setError(msg);
        return;
      }
      dispatch(setCredentials(res));
      dispatch(
        notify({
          tone: "success",
          title: "Signed in",
          body: `${res.user.name} · ${roleStyle(res.user.role).label} session started.`,
        })
      );
      dispatch(pushToast({ tone: "success", title: `Welcome back, ${res.user.name}` }));
      router.replace(getSafeRedirectTarget());
    } catch (err: unknown) {
      const er = err as { data?: { error?: string }; status?: number | string };
      setError(
        er?.data?.error ??
          (er?.status === "FETCH_ERROR"
            ? "Cannot reach the gateway API. Is the backend running on port 8081?"
            : "Unable to sign in. Check your credentials and try again.")
      );
    }
  };

  return (
    <div className="flex min-h-screen bg-white">
      {/* ------------------------------------------------ Form side */}
      <div className="flex w-full flex-col justify-center px-5 py-10 sm:px-10 lg:w-[52%] lg:px-16 xl:px-24">
        <div className="mx-auto w-full max-w-[400px]">
          <div className="mb-9 flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2.5 transition-opacity hover:opacity-85">
              {brand?.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={brand.logo_url}
                  alt={brand.brand_name || "Brand"}
                  className="h-9 w-9 rounded-[10px] border border-line bg-white object-contain p-0.5"
                />
              ) : brandLoading ? (
                <span className="h-9 w-9 rounded-[10px] bg-slate-100" />
              ) : (
                <Logo className="h-9 w-9 rounded-[10px]" />
              )}
              <div className="leading-none">
                <p className="text-[15px] font-semibold tracking-[-0.015em] text-slate-900">
                  {brand?.brand_name || (brandLoading ? "\u00A0" : "New Gateway")}
                </p>
                <p className="mt-1 text-[11.5px] font-medium text-slate-400">
                  {brand?.tagline || (brandLoading ? "\u00A0" : "Control Console")}
                </p>
              </div>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-[12px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              ← Home
            </Link>
          </div>

          {allowSignup && (
            <div className="mb-6 flex items-center gap-1 rounded-xl bg-sunken p-1">
              <Link
                href={copy.loginHref}
                className={cn(
                  "flex-1 rounded-lg py-2 text-center text-[13px] font-semibold transition-all",
                  mode === "login"
                    ? "bg-white text-slate-900 shadow-card"
                    : "text-slate-500 hover:text-slate-800"
                )}
              >
                Sign in
              </Link>
              <Link
                href={copy.signupHref}
                className={cn(
                  "flex-1 rounded-lg py-2 text-center text-[13px] font-semibold transition-all",
                  mode === "register"
                    ? "bg-white text-slate-900 shadow-card"
                    : "text-slate-500 hover:text-slate-800"
                )}
              >
                Create account
              </Link>
            </div>
          )}

          {mode === "login" ? (
            <>
              <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-slate-900">
                {copy.loginTitle}
              </h1>
              <p className="mt-1.5 text-[14px] text-slate-500">{copy.loginSubtitle}</p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <Field label="Email address" required>
                  <div className="relative">
                    <Icon.Mail
                      width={16}
                      height={16}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <Input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="h-11 pl-9.5"
                    />
                  </div>
                </Field>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[12.5px] font-medium text-slate-700">
                      Password<span className="ml-0.5 text-rose-500" aria-hidden="true">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(email.trim());
                        setForgotStep("email");
                        setResetCode("");
                        setDevResetCode("");
                        setResetEmailSent(false);
                        setResetNewPass("");
                        setShowResetPass(false);
                        setForgotErr(null);
                        setForgotOpen(true);
                      }}
                      className="cursor-pointer text-[12px] font-medium text-brand-600 hover:text-brand-700 hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Icon.Lock
                      width={16}
                      height={16}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <Input
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="h-11 pl-9.5 pr-16"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[12px] font-medium text-slate-400 transition-colors hover:text-slate-700"
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5"
                    style={{ animation: "var(--animate-pop-in)" }}
                  >
                    <Icon.Alert width={16} height={16} className="mt-px shrink-0 text-rose-500" />
                    <p className="text-[12.5px] leading-5 text-rose-700">{error}</p>
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  loading={isLoading}
                  className="h-11 w-full text-[14px]"
                >
                  {isLoading ? "Signing in…" : "Sign in"}
                </Button>
              </form>

              <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-line bg-slate-50/80 px-3.5 py-2.5 text-[12px]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-slate-500 ring-1 ring-line">
                    <Icon.Shield width={14} height={14} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium text-slate-700">
                      Current IP:{" "}
                      <span className="font-mono text-slate-900">
                        {loadingIP ? "Detecting…" : ipInfo?.ip || "Unknown"}
                      </span>
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {loadingIP
                        ? "Resolving location…"
                        : ipLocation
                        ? `${ipLocation}${ipInfo?.isp ? ` · ${ipInfo.isp}` : ""}`
                        : "Local / Private network"}
                    </p>
                  </div>
                </div>
                {ipInfo?.country_code && (
                  <span className="shrink-0 rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 ring-1 ring-line">
                    {ipInfo.country_code}
                  </span>
                )}
              </div>
            </>
          ) : (
            <>
              <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-slate-900">
                {copy.registerTitle}
              </h1>
              <p className="mt-1 text-[13.5px] text-slate-500">{copy.registerSubtitle}</p>

              <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
                {portal === "agent" && (
                  <div>
                    <span className="mb-1.5 block text-[12.5px] font-medium text-slate-700">Account type</span>
                    <div className="grid grid-cols-2 gap-2">
                      {(["partner", "agent"] as const).map((r) => {
                        const rs = roleStyle(r);
                        const active = regRole === r;
                        return (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setRegRole(r)}
                            className={cn(
                              "cursor-pointer rounded-lg border px-2.5 py-2 text-center text-[12.5px] font-semibold transition-all",
                              active
                                ? "border-brand-400 bg-brand-50 text-brand-700 shadow-ring"
                                : "border-line bg-white text-slate-600 hover:border-slate-300"
                            )}
                          >
                            {rs.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Full name" required>
                    <Input required value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="Your full name" />
                  </Field>
                  <Field label="Phone / Telegram" required>
                    <Input required value={kycPhone} onChange={(e) => setKycPhone(e.target.value)} placeholder="017XXXXXXXX" />
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Email address" required>
                    <Input type="email" required value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder="you@example.com" />
                  </Field>
                  <Field label="Password" hint="min 6 chars" required>
                    <div className="relative">
                      <Input
                        type={showRegPassword ? "text" : "password"}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="••••••••"
                        className="pr-14"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[11.5px] font-medium text-slate-400 hover:text-slate-700"
                      >
                        {showRegPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="NID / Passport / Trade ID" hint="optional">
                    <Input value={kycNid} onChange={(e) => setKycNid(e.target.value)} placeholder="1234567890" />
                  </Field>
                  <Field label="Business / Shop name" hint="optional">
                    <Input value={kycBusiness} onChange={(e) => setKycBusiness(e.target.value)} placeholder="Acme Enterprise" />
                  </Field>
                </div>

                {portal === "agent" && regRole === "agent" && (
                  <Field label="Preferred partner" hint="optional — admin can assign">
                    <Select value={regPartnerId} onChange={(e) => setRegPartnerId(e.target.value)}>
                      <option value="">Assign during verification</option>
                      {partners.map((p) => (
                        <option key={p.id} value={String(p.id)}>{p.name}</option>
                      ))}
                    </Select>
                  </Field>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <span className="mb-1.5 block text-[12px] font-medium text-slate-700">Your Photo / Selfie</span>
                    <div className="flex items-center gap-2.5 rounded-lg border border-line bg-sunken/30 p-2">
                      {kycPhoto ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={kycPhoto} alt="Selfie preview" className="h-10 w-10 shrink-0 rounded-lg object-cover border border-line" />
                      ) : (
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                          <Icon.User width={16} height={16} />
                        </span>
                      )}
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-line bg-white px-2.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50">
                          <Icon.Plus width={13} height={13} />
                          {kycPhoto ? "Change" : "Upload photo"}
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => { void handleImageUpload(setKycPhoto, e.target.files?.[0]); e.target.value = ""; }} />
                        </label>
                        {kycPhoto && (
                          <button type="button" onClick={() => setKycPhoto("")} className="cursor-pointer text-[11.5px] text-rose-600 hover:underline">
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <span className="mb-1.5 block text-[12px] font-medium text-slate-700">NID / Trade License</span>
                    <div className="flex items-center gap-2.5 rounded-lg border border-line bg-sunken/30 p-2">
                      {kycDocument && (kycDocument.startsWith("data:image") || /\.(png|jpe?g|webp|gif|svg)$/i.test(kycDocument)) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={kycDocument} alt="Document preview" className="h-10 w-10 shrink-0 rounded-lg object-cover border border-line" />
                      ) : (
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                          <Icon.Shield width={16} height={16} />
                        </span>
                      )}
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-line bg-white px-2.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50">
                          <Icon.Plus width={13} height={13} />
                          {kycDocument ? "Change" : "Upload NID"}
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => { void handleImageUpload(setKycDocument, e.target.files?.[0]); e.target.value = ""; }} />
                        </label>
                        {kycDocument && (
                          <button type="button" onClick={() => setKycDocument("")} className="cursor-pointer text-[11.5px] text-rose-600 hover:underline">
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <SecurityCaptcha
                  answer={captchaAnswer}
                  onAnswerChange={setCaptchaAnswer}
                  onCaptchaIdChange={setCaptchaId}
                  refreshKey={captchaRefreshKey}
                />

                {error && (
                  <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5">
                    <Icon.Alert width={16} height={16} className="mt-px shrink-0 text-rose-500" />
                    <p className="text-[12.5px] leading-5 text-rose-700">{error}</p>
                  </div>
                )}

                <Button type="submit" variant="primary" loading={isLoading} className="h-11 w-full text-[14px]">
                  {isLoading ? "Submitting KYC…" : "Create account & submit KYC"}
                </Button>
              </form>
            </>
          )}

        </div>
      </div>

      {/* ----------------------------------------------- Brand side */}
      <div className="relative hidden overflow-hidden bg-slate-50 lg:flex lg:w-[48%] lg:items-center lg:justify-center">
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.55]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 15%, #e0e7ff 0, transparent 45%), radial-gradient(circle at 85% 80%, #ede9fe 0, transparent 45%)",
          }}
        />
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(15,23,42,.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,.045) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
            maskImage: "radial-gradient(ellipse at center, black 35%, transparent 78%)",
          }}
        />

        <div className="relative z-10 max-w-[420px] px-12">
          <h2 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.025em] text-slate-900">
            One console for every role in your gateway.
          </h2>
          <p className="mt-3 text-[14px] leading-6 text-slate-600">
            Admins, merchants, partners and agents share one surface — the
            permissions attached to the session decide what renders.
          </p>

          <ul className="mt-8 space-y-3.5">
            {HIGHLIGHTS.map((h) => (
              <li key={h.title} className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-brand-600 shadow-card">
                  <h.icon width={17} height={17} />
                </span>
                <span>
                  <span className="block text-[13.5px] font-semibold text-slate-900">
                    {h.title}
                  </span>
                  <span className="mt-0.5 block text-[12.5px] leading-5 text-slate-500">
                    {h.body}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        maxWidth="max-w-md"
        title={forgotStep === "email" ? "Forgot password" : "Reset your password"}
        subtitle={
          forgotStep === "email"
            ? "Enter your account email to generate a 6-digit reset code."
            : `Enter the 6-digit code for ${forgotEmail} and choose a new password.`
        }
      >
        {forgotStep === "email" ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setForgotErr(null);
              try {
                const res = await forgotPassword({ email: forgotEmail.trim() }).unwrap();
                setResetEmailSent(Boolean(res.email_sent));
                if (res.reset_code) {
                  setDevResetCode(res.reset_code);
                  setResetCode(res.reset_code);
                } else {
                  setDevResetCode("");
                }
                setForgotStep("reset");
              } catch (err: unknown) {
                const er = err as { data?: { error?: string } };
                setForgotErr(er?.data?.error ?? "Could not send reset code.");
              }
            }}
            className="space-y-4"
          >
            <Field label="Account email" required>
              <Input
                type="email"
                required
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="name@company.com"
              />
            </Field>
            {forgotErr && (
              <p className="text-[12.5px] font-medium text-rose-600">{forgotErr}</p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setForgotOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={sendingReset}>
                Get reset code
              </Button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setForgotErr(null);
              try {
                await resetPassword({
                  email: forgotEmail.trim(),
                  code: resetCode.trim(),
                  new_password: resetNewPass,
                }).unwrap();
                setEmail(forgotEmail.trim());
                setPassword(resetNewPass);
                setForgotOpen(false);
                dispatch(
                  pushToast({
                    tone: "success",
                    title: "Password reset",
                    body: "You can now sign in with your new password.",
                  })
                );
              } catch (err: unknown) {
                const er = err as { data?: { error?: string } };
                setForgotErr(er?.data?.error ?? "Reset failed.");
              }
            }}
            className="space-y-3.5"
          >
            {resetEmailSent && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12.5px] text-emerald-800">
                A 6-digit verification code has been sent to <span className="font-medium">{forgotEmail.trim()}</span>.
              </div>
            )}
            {devResetCode && (
              <div className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-[12.5px] text-brand-800">
                Reset code: <span className="font-mono font-bold">{devResetCode}</span> (valid 15 min)
              </div>
            )}
            <Field label="6-digit reset code" required>
              <Input
                required
                inputMode="numeric"
                maxLength={6}
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                placeholder="123456"
                className="font-mono tracking-widest"
              />
            </Field>
            <Field label="New password" hint="min 6 chars" required>
              <div className="relative">
                <Input
                  type={showResetPass ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={resetNewPass}
                  onChange={(e) => setResetNewPass(e.target.value)}
                  placeholder="••••••••"
                  className="pr-14"
                />
                <button
                  type="button"
                  onClick={() => setShowResetPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[11.5px] font-medium text-slate-400 hover:text-slate-700"
                >
                  {showResetPass ? "Hide" : "Show"}
                </button>
              </div>
            </Field>
            {forgotErr && (
              <p className="text-[12.5px] font-medium text-rose-600">{forgotErr}</p>
            )}
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setForgotStep("email")}
                className="cursor-pointer text-[12px] font-medium text-slate-500 hover:text-slate-800"
              >
                ← Change email
              </button>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setForgotOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" loading={resettingPassword}>
                  Reset password
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
