"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useLoginMutation } from "@/store/apiSlice";
import { setCredentials } from "@/store/authSlice";
import { notify, pushToast } from "@/store/uiSlice";
import { Icon, Logo } from "@/components/ui/Icons";
import { Button, Field, Input } from "@/components/ui/primitives";
import { cn, roleStyle } from "@/lib/cn";

const DEMO = [
  { role: "admin", email: "admin@gateway.local", blurb: "Full console access" },
  { role: "merchant", email: "merchant@gateway.local", blurb: "Merchant workspace" },
  { role: "partner", email: "partner@gateway.local", blurb: "Manages agents" },
  { role: "agent", email: "agent1@gateway.local", blurb: "Operates under partner" },
];

const HIGHLIGHTS = [
  { icon: Icon.Shield, title: "Granular RBAC", body: "Permissions resolved per role, enforced on every request." },
  { icon: Icon.Hierarchy, title: "Partner hierarchy", body: "Partners own their agents — scoped reads and writes." },
  { icon: Icon.Key, title: "JWT sessions", body: "Signed tokens checked against live account status." },
];

export default function LoginPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { token, hydrated } = useAppSelector((s) => s.auth);
  const [login, { isLoading }] = useLoginMutation();

  const [email, setEmail] = useState("admin@gateway.local");
  const [password, setPassword] = useState("password123");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated && token) router.replace("/overview");
  }, [hydrated, token, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await login({ email, password }).unwrap();
      dispatch(setCredentials(res));
      dispatch(
        notify({
          tone: "success",
          title: "Signed in",
          body: `${res.user.name} · ${roleStyle(res.user.role).label} session started.`,
        })
      );
      dispatch(pushToast({ tone: "success", title: `Welcome back, ${res.user.name}` }));
      router.replace("/overview");
    } catch (err: unknown) {
      const e = err as { data?: { error?: string }; status?: number | string };
      setError(
        e?.data?.error ??
          (e?.status === "FETCH_ERROR"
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
          <div className="mb-9 flex items-center gap-2.5">
            <Logo className="h-9 w-9 rounded-[10px]" />
            <div className="leading-none">
              <p className="text-[15px] font-semibold tracking-[-0.015em] text-slate-900">
                New Gateway
              </p>
              <p className="mt-1 text-[11.5px] font-medium text-slate-400">
                Control Console
              </p>
            </div>
          </div>

          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-slate-900">
            Sign in to your workspace
          </h1>
          <p className="mt-1.5 text-[14px] text-slate-500">
            Your role determines what you can see and change.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <Field label="Email address">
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
                  placeholder="name@gateway.local"
                  className="h-11 pl-9.5"
                />
              </div>
            </Field>

            <Field label="Password">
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
            </Field>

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

          <div className="mt-8">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-px flex-1 bg-line" />
              <span className="text-[11.5px] font-medium uppercase tracking-[0.07em] text-slate-400">
                Demo accounts
              </span>
              <span className="h-px flex-1 bg-line" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {DEMO.map((acc) => {
                const rs = roleStyle(acc.role);
                const active = email === acc.email;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword("password123");
                      setError(null);
                    }}
                    className={cn(
                      "cursor-pointer rounded-lg border px-3 py-2.5 text-left transition-all duration-150",
                      active
                        ? "border-brand-300 bg-brand-50 shadow-ring"
                        : "border-line bg-white hover:border-slate-300 hover:bg-slate-50"
                    )}
                  >
                    <span className="flex items-center gap-1.5">
                      <span className={cn("h-1.5 w-1.5 rounded-full", rs.dot)} />
                      <span className="text-[12.5px] font-semibold text-slate-900">
                        {rs.label}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[11.5px] text-slate-500">
                      {acc.blurb}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-center text-[11.5px] text-slate-400">
              All demo accounts use the password{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-600">
                password123
              </code>
            </p>
          </div>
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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-white/70 px-2.5 py-1 text-[11.5px] font-medium text-brand-700 backdrop-blur">
            <Icon.Spark width={13} height={13} />
            Go · PostgreSQL · Next.js
          </span>

          <h2 className="mt-5 text-[28px] font-semibold leading-[1.2] tracking-[-0.025em] text-slate-900">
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
    </div>
  );
}
