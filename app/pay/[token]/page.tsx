"use client";

import { Suspense, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useParams, useRouter } from "next/navigation";
import { useGetBrandSettingsQuery, useGetPublicEnvironmentQuery } from "@/store/apiSlice";
import { Icon, Logo } from "@/components/ui/Icons";
import { Badge, Button, Card, Field, Input } from "@/components/ui/primitives";
import { cn, mfsTypeLabel } from "@/lib/cn";
import { useInspectGuard } from "@/lib/useInspectGuard";
import { readLang, saveLang, translate, type Lang } from "./i18n";

interface PaymentSession {
  id: number;
  token: string;
  merchant_id: number;
  merchant_name: string;
  reference: string;
  amount: number;
  method: string;
  mfs_type: string;
  method_locked?: boolean;
  mfs_number: string;
  from_number?: string;
  note: string;
  redirect_url: string;
  success_url?: string;
  expires_at?: string;
  created_at?: string;
  trx_id: string;
  status: "initiated" | "verifying" | "completed" | "failed" | "pending" | "cancelled";
  test_mode: boolean;
}

const noopSubscribe = () => () => {};

/** Seconds shown before the checkout returns to the merchant or closes. */
const AUTO_CLOSE_SECONDS = 5;
const DEFAULT_TIMEOUT_MS = 10 * 60 * 1000;

function formatCountdown(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

interface AvailableChannel {
  method: string;
  mfs_type: string;
  numbers: string[];
  available: number;
}

const CHANNEL_STYLE: Record<string, { label: string }> = {
  bkash: { label: "bKash" },
  nagad: { label: "Nagad" },
  rocket: { label: "Rocket" },
};

/** Re-points the brand-* colour utilities at the wallet's logo colour for everything inside. */
function brandVars(shades: Record<number, string>): CSSProperties {
  return Object.fromEntries(
    Object.entries(shades).map(([k, v]) => [`--color-brand-${k}`, v])
  ) as CSSProperties;
}

const CHANNEL_THEME: Record<string, CSSProperties> = {
  bkash: brandVars({ 50: "#fdf2f7", 400: "#f062a0", 500: "#e2136e", 600: "#e2136e", 700: "#b80f59", 800: "#930c47" }),
  nagad: brandVars({ 50: "#fff4ed", 400: "#f7941d", 500: "#ec1d24", 600: "#ec1d24", 700: "#c4161c", 800: "#9c1116" }),
  rocket: brandVars({ 50: "#faf3fb", 400: "#b565bd", 500: "#8c3494", 600: "#8c3494", 700: "#742b7a", 800: "#5b2160" }),
};

/** Wallet logo on a white tile, so it reads on both white and wallet-coloured surfaces. */
function WalletLogo({ method, className }: { method: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/mfs/${method}.png`}
      alt={CHANNEL_STYLE[method]?.label ?? method}
      className={cn("shrink-0 rounded-xl border border-line bg-white object-contain p-0.5", className)}
    />
  );
}

function LangSwitch({ lang, onChange }: { lang: Lang; onChange: (lang: Lang) => void }) {
  return (
    <div role="group" aria-label="Language / ভাষা" className="inline-flex shrink-0 rounded-lg border border-line bg-white p-0.5">
      {(["bn", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={lang === l}
          onClick={() => onChange(l)}
          className={cn(
            "cursor-pointer rounded-md px-2 py-1 text-[11.5px] font-semibold leading-none transition-colors",
            lang === l ? "bg-brand-600 text-white" : "text-slate-500 hover:text-slate-900"
          )}
        >
          {l === "bn" ? "বাংলা" : "English"}
        </button>
      ))}
    </div>
  );
}

function HostedCheckoutInner() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params?.token ?? "";

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8080";

  const [session, setSession] = useState<PaymentSession | null>(null);
  const [availableChannels, setAvailableChannels] = useState<AvailableChannel[]>([]);
  const [selectingChannel, setSelectingChannel] = useState<string | null>(null);
  const [choosingMethod, setChoosingMethod] = useState(false);
  const [selectErr, setSelectErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [trxId, setTrxId] = useState("");
  const [senderNumber, setSenderNumber] = useState("");
  const [senderDismissed, setSenderDismissed] = useState(false);
  const [senderErr, setSenderErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const { data: brandData } = useGetBrandSettingsQuery();
  const { data: envData } = useGetPublicEnvironmentQuery();
  // Brand settings come from a client-side cache the server render does not
  // have; using them only after mount keeps server and client HTML identical
  // (the mismatch raised a hydration error and the Next.js "Issue" badge).
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const brand = mounted ? brandData?.brand : undefined;
  const detectedLang = useSyncExternalStore(noopSubscribe, readLang, () => "en" as const);
  const [chosenLang, setChosenLang] = useState<Lang | null>(null);
  const lang = chosenLang ?? detectedLang;
  const t = (text: string, vars?: Record<string, string | number>) => translate(lang, text, vars);
  const changeLang = (next: Lang) => {
    setChosenLang(next);
    saveLang(next);
  };
  const [copiedNum, setCopiedNum] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [closeIn, setCloseIn] = useState<number | null>(null);
  const [closeBlocked, setCloseBlocked] = useState(false);
  const [timeLeftSec, setTimeLeftSec] = useState<number | null>(null);
  const serverOffsetRef = useRef(0);
  const expiringRef = useRef(false);
  const brandName = brand?.brand_name?.trim() || "New Gateway";

  // Customer-facing page: no right-click / DevTools shortcuts.
  useInspectGuard();

  // Tab title follows the payment state.
  useEffect(() => {
    const amount = session ? `৳${session.amount.toLocaleString()}` : "";
    const title = !session
      ? "Checkout · {brand}"
      : session.status === "completed"
        ? "Payment successful · {brand}"
        : session.status === "pending"
          ? "Payment pending · {brand}"
          : session.status === "failed"
            ? "Payment failed · {brand}"
            : session.status === "verifying"
              ? "Verifying {amount} · {brand}"
              : "Pay {amount} · {brand}";
    document.title = translate(lang, title, { amount, brand: brandName });
  }, [session, brandName, lang]);

  // Load initial payment session
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetch(`${apiBase}/api/payments/session/${encodeURIComponent(token)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Payment link is invalid or expired.");
        return res.json();
      })
      .then((data: { session: PaymentSession; available_channels?: AvailableChannel[]; server_time?: string }) => {
        if (cancelled) return;
        if (data.server_time) {
          const parsed = Date.parse(data.server_time);
          if (!Number.isNaN(parsed)) {
            serverOffsetRef.current = parsed - Date.now();
          }
        }
        setSession(data.session);
        if (data.available_channels) setAvailableChannels(data.available_channels);
        if (data.session.trx_id) setTrxId(data.session.trx_id);
      })
      .catch((err: Error) => {
        if (!cancelled) setLoadErr(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, apiBase]);

  // Connect WebSocket for live server verification response
  useEffect(() => {
    if (!token) return;
    const wsUrl = apiBase.replace(/^http/, "ws") + `/api/ws/payments/${encodeURIComponent(token)}`;
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(wsUrl);
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => setWsConnected(false);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as {
            type?: string;
            status?: PaymentSession["status"];
            trx_id?: string;
            redirect_url?: string;
            success_url?: string;
            expires_at?: string;
          };
          if (msg.status) {
            setSession((prev) =>
              prev
                ? {
                    ...prev,
                    status: msg.status!,
                    trx_id: msg.trx_id ?? prev.trx_id,
                    redirect_url: msg.redirect_url ?? prev.redirect_url,
                    success_url: msg.success_url ?? prev.success_url,
                    expires_at: msg.expires_at ?? prev.expires_at,
                  }
                : prev
            );
          }
        } catch {
          // ignore malformed frames
        }
      };
    } catch {
      // ignore ws errors
    }
    return () => {
      ws?.close();
    };
  }, [token, apiBase]);

  // Polling fallback while awaiting verification/approval
  useEffect(() => {
    if (!token || !session) return;
    if (session.status !== "initiated" && session.status !== "verifying") return;
    const id = setInterval(() => {
      fetch(`${apiBase}/api/payments/session/${encodeURIComponent(token)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { session?: PaymentSession; server_time?: string } | null) => {
          if (data?.server_time) {
            const parsed = Date.parse(data.server_time);
            if (!Number.isNaN(parsed)) {
              serverOffsetRef.current = parsed - Date.now();
            }
          }
          if (data?.session) setSession(data.session);
        })
        .catch(() => {});
    }, 3000);
    return () => clearInterval(id);
  }, [token, apiBase, session?.status]);

  // Countdown timer: if payment does not succeed in time, mark session pending and close/redirect.
  const isActiveTimer =
    !!session &&
    (session.status === "initiated" ||
      session.status === "verifying" ||
      session.status === "failed");
  const expiresMs = session?.expires_at
    ? Date.parse(session.expires_at)
    : session?.created_at
      ? Date.parse(session.created_at) + DEFAULT_TIMEOUT_MS
      : null;
  const createdMs = session?.created_at ? Date.parse(session.created_at) : null;
  const totalDurationSec =
    expiresMs && createdMs && expiresMs > createdMs
      ? Math.max(1, Math.round((expiresMs - createdMs) / 1000))
      : Math.round(DEFAULT_TIMEOUT_MS / 1000);

  useEffect(() => {
    if (!token || !isActiveTimer || !expiresMs || Number.isNaN(expiresMs)) return;

    const triggerExpire = () => {
      if (expiringRef.current) return;
      expiringRef.current = true;
      fetch(`${apiBase}/api/payments/session/${encodeURIComponent(token)}/expire`, {
        method: "POST",
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { session?: PaymentSession } | null) => {
          if (data?.session) {
            setSession(data.session);
          } else {
            setSession((prev) => (prev ? { ...prev, status: "pending" } : prev));
          }
        })
        .catch(() => {
          setSession((prev) => (prev ? { ...prev, status: "pending" } : prev));
        });
    };

    const tick = () => {
      const rem = Math.max(
        0,
        Math.ceil((expiresMs - (Date.now() + serverOffsetRef.current)) / 1000)
      );
      setTimeLeftSec(rem);
      if (rem <= 0) {
        triggerExpire();
      }
    };

    const init = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(init);
      clearInterval(id);
    };
  }, [token, apiBase, isActiveTimer, expiresMs]);

  // Tell an embedding merchant page (iframe) or the opener (popup) about the
  // final result, so it can react without polling.
  useEffect(() => {
    if (
      !session ||
      (session.status !== "completed" &&
        session.status !== "failed" &&
        session.status !== "pending")
    ) {
      return;
    }
    const msg = {
      type: "newgateway:payment",
      status: session.status,
      token: session.token,
      reference: session.reference,
      trx_id: session.trx_id,
      amount: session.amount,
    };
    try {
      if (window.parent && window.parent !== window) window.parent.postMessage(msg, "*");
      window.opener?.postMessage(msg, "*");
    } catch {
      // cross-origin parents may refuse; nothing else to do
    }
  }, [session]);

  const buildRedirectTarget = (raw: string | undefined, s: PaymentSession | null) => {
    let trimmed = raw?.trim();
    if (!trimmed || !s) return "";
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith("/")) {
      trimmed = `https://${trimmed}`;
    }
    try {
      const url = new URL(trimmed, window.location.origin);
      url.searchParams.set("token", s.token);
      if (s.reference) url.searchParams.set("reference", s.reference);
      url.searchParams.set("status", s.status);
      if (s.trx_id) url.searchParams.set("trx_id", s.trx_id);
      return /^https?:\/\//i.test(trimmed) ? url.toString() : `${url.pathname}${url.search}${url.hash}`;
    } catch {
      return trimmed;
    }
  };

  const finishCheckout = () => {
    const rawTarget =
      session?.status === "completed"
        ? session?.success_url?.trim() || session?.redirect_url?.trim()
        : session?.redirect_url?.trim();
    const target = buildRedirectTarget(rawTarget, session);
    if (target && /^https?:\/\//i.test(target)) {
      window.location.href = target;
      return;
    }
    if (target && target.startsWith("/")) {
      router.push(target);
      return;
    }
    if (window.self !== window.top) {
      // Embedded: the merchant page got the postMessage above and closes the frame.
      setCloseBlocked(true);
      return;
    }
    window.close();
    // Browsers only let a script close windows it opened; otherwise say so.
    setTimeout(() => setCloseBlocked(true), 300);
  };
  const finishRef = useRef(finishCheckout);
  useEffect(() => {
    finishRef.current = finishCheckout;
  });

  // Auto close: after a completed, pending, or cancelled payment, count down and
  // return to the merchant's redirect/success URL, or close the window when there is none.
  const shouldAutoClose =
    session?.status === "completed" ||
    session?.status === "pending" ||
    session?.status === "cancelled";
  useEffect(() => {
    if (!shouldAutoClose) return;
    let left = AUTO_CLOSE_SECONDS;
    const start = setTimeout(() => setCloseIn(left), 0);
    const id = setInterval(() => {
      left -= 1;
      setCloseIn(left);
      if (left <= 0) {
        clearInterval(id);
        finishRef.current();
      }
    }, 1000);
    return () => {
      clearTimeout(start);
      clearInterval(id);
    };
  }, [shouldAutoClose]);

  const selectChannel = async (method: string, mfsType: string) => {
    if (!session) return;
    setSelectErr(null);
    setSelectingChannel(`${method}:${mfsType}`);
    try {
      const res = await fetch(`${apiBase}/api/payments/session/${encodeURIComponent(token)}/select`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method, mfs_type: mfsType }),
      });
      const data = (await res.json()) as { session?: PaymentSession; error?: string };
      if (!res.ok || !data.session) {
        throw new Error(data.error || "Could not assign receiving number");
      }
      setSession(data.session);
      setChoosingMethod(false);
    } catch (err) {
      setSelectErr(err instanceof Error ? err.message : "Could not select payment method");
    } finally {
      setSelectingChannel(null);
    }
  };

  const handleCancel = async () => {
    if (!session || cancelling) return;
    setCancelling(true);
    try {
      const res = await fetch(`${apiBase}/api/payments/session/${encodeURIComponent(token)}/cancel`, {
        method: "POST",
      });
      const data = (await res.json()) as { session?: PaymentSession };
      if (res.ok && data.session) {
        setSession(data.session);
      } else {
        setSession({ ...session, status: "cancelled" });
      }
    } catch {
      setSession({ ...session, status: "cancelled" });
    } finally {
      setCancelling(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitErr(null);
    if (!trxId.trim()) {
      setSubmitErr("Please enter the MFS Transaction ID (TrxID).");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(
        `${apiBase}/api/payments/session/${encodeURIComponent(token)}/submit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            trx_id: trxId.trim(),
            ...(senderNumber.trim() ? { from_number: senderNumber.trim() } : {}),
          }),
        }
      );
      const data = (await res.json()) as { session?: PaymentSession; error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Verification failed");
      }
      if (data.session) {
        setSession(data.session);
      }
    } catch (err: unknown) {
      setSubmitErr(err instanceof Error ? err.message : "Could not submit TrxID.");
    } finally {
      setSubmitting(false);
    }
  };

  const copyNumber = () => {
    if (!session?.mfs_number) return;
    navigator.clipboard?.writeText(session.mfs_number).catch(() => {});
    setCopiedNum(true);
    setTimeout(() => setCopiedNum(false), 1800);
  };

  const ch = session
    ? CHANNEL_STYLE[session.method.toLowerCase()] ?? { label: session.method }
    : null;

  const methodLabel = t(ch?.label || "MFS");
  const merchantName = session?.merchant_name || t("the merchant");
  const closeSec = closeIn ?? AUTO_CLOSE_SECONDS;
  // While the customer is picking another method, no single wallet owns the page.
  const theme = session && !choosingMethod ? CHANNEL_THEME[session.method.toLowerCase()] : undefined;

  const methodKey = session?.method.toLowerCase() ?? "";
  const hasLogo = methodKey in CHANNEL_STYLE;
  // Result screens keep the white card so success/failure colours stay clear.
  const surface = theme && session?.status === "initiated" ? "wallet-surface" : "";

  const showSenderPopup =
    mounted &&
    session?.status === "initiated" &&
    !senderDismissed &&
    !session.from_number &&
    envData?.environment?.senderNumberPopup !== false;

  const normalizeBDPhone = (raw: string): string | null => {
    let digits = raw.replace(/\D/g, "");
    if (digits.startsWith("880") && digits.length === 13) {
      digits = "0" + digits.slice(3);
    }
    return /^01[3-9]\d{8}$/.test(digits) ? digits : null;
  };

  const handleConfirmSenderNumber = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeBDPhone(senderNumber.trim());
    if (!cleaned) {
      setSenderErr("Please enter a valid Bangladeshi mobile number (e.g. 017XXXXXXXX).");
      return;
    }
    setSenderErr(null);
    setSenderNumber(cleaned);
    setSenderDismissed(true);
    void fetch(`${apiBase}/api/payments/session/${encodeURIComponent(token)}/sender`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from_number: cleaned }),
    }).catch(() => {});
  };

  return (
    <div
      lang={lang}
      style={theme}
      className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10"
    >
      {showSenderPopup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("Enter your number")}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
        >
          <div className={cn("w-full max-w-sm rounded-2xl border border-line bg-white p-5 shadow-pop", surface)}>
            <div className="mb-3 flex justify-end">
              <LangSwitch lang={lang} onChange={changeLang} />
            </div>
            <div className="flex items-center gap-2.5">
              {hasLogo ? (
                <WalletLogo method={methodKey} className="h-12 w-12" />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon.Card width={18} height={18} />
                </span>
              )}
              <div>
                <h2 className="wallet-text text-[15px] font-semibold text-slate-900">{t("Enter your number")}</h2>
                <p className="wallet-text text-[12px] text-slate-500">
                  {t("Enter the {method} number you will pay from", { method: methodLabel })}
                </p>
              </div>
            </div>
            <form onSubmit={handleConfirmSenderNumber} className="mt-4 space-y-3">
              <Field label={t("Your mobile number")} required>
                <Input
                  type="tel"
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  autoFocus
                  className="font-mono text-[14px] focus:shadow-brand-500/15"
                />
              </Field>
              {senderErr && (
                <p className="wallet-error text-[12px] font-medium text-rose-600">{t(senderErr)}</p>
              )}
              <Button type="submit" variant="primary" className="wallet-btn w-full">
                {t("Continue to Payment")}
              </Button>
            </form>
          </div>
        </div>
      )}
      <div className="w-full max-w-[440px] space-y-4">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            {brand?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={brand.logo_url}
                alt={brand.brand_name || "Brand"}
                className="h-8 w-8 rounded-[9px] border border-line bg-white object-contain p-0.5"
              />
            ) : (
              <Logo className="h-8 w-8 rounded-[9px]" />
            )}
            <div className="leading-none">
              <span className="block text-[14.5px] font-semibold text-slate-900">
                {brandName}
              </span>
              <span className="mt-0.5 block text-[11px] text-slate-400">
                {t("Secure MFS Checkout")}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <LangSwitch lang={lang} onChange={changeLang} />
            {session?.test_mode && (
              <Badge className="bg-amber-50 text-amber-700 ring-amber-600/15">
                {t("Test Mode")}
              </Badge>
            )}
            <span
              title={wsConnected ? "WebSocket connected" : "Connecting WebSocket…"}
              className={cn(
                "h-2 w-2 rounded-full",
                wsConnected ? "bg-emerald-500" : "bg-slate-300"
              )}
            />
          </div>
        </div>

        <Card className={cn("overflow-hidden", surface)}>
          {isActiveTimer && timeLeftSec !== null && (
            <div
              className={cn(
                "border-b px-5 py-2.5",
                timeLeftSec <= 15
                  ? "wallet-box border-rose-200 bg-rose-50/80 text-rose-700"
                  : timeLeftSec <= 60
                    ? "wallet-box border-amber-200 bg-amber-50/80 text-amber-800"
                    : "wallet-band border-line-soft bg-slate-50/80 text-slate-600"
              )}
            >
              <div className="flex items-center justify-between text-[12px] font-medium">
                <span>{t("Complete payment within")}</span>
                <span className="tnum font-mono text-[13px] font-bold">
                  {formatCountdown(timeLeftSec)}
                </span>
              </div>
              <div className={cn("mt-1.5 h-1 w-full overflow-hidden rounded-full bg-black/10", timeLeftSec > 60 && "wallet-track")}>
                <div
                  className={cn(
                    "h-full transition-all duration-1000",
                    timeLeftSec <= 15
                      ? "bg-rose-500"
                      : timeLeftSec <= 60
                        ? "bg-amber-500"
                        : "wallet-bar bg-brand-600"
                  )}
                  style={{
                    width: `${Math.min(100, Math.max(0, (timeLeftSec / totalDurationSec) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
              <p className="text-[13px] font-medium text-slate-500">
                {t("Loading payment session…")}
              </p>
            </div>
          ) : loadErr || !session ? (
            <div className="px-6 py-12 text-center">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                <Icon.Alert width={20} height={20} />
              </div>
              <p className="text-[15px] font-semibold text-slate-900">
                {t("Invalid payment link")}
              </p>
              <p className="mt-1 text-[12.5px] text-slate-500">
                {t(loadErr ?? "This checkout session does not exist.")}
              </p>
            </div>
          ) : session.status === "verifying" ? (
            /* Gateway Verifying / Loading State */
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="relative mb-5 flex h-14 w-14 items-center justify-center">
                <span className="absolute inset-0 animate-ping rounded-full bg-brand-400/30" />
                <span className="flex h-12 w-12 animate-spin items-center justify-center rounded-full border-[3px] border-brand-600 border-t-transparent" />
              </div>
              <p className="text-[16px] font-semibold text-slate-900">
                {t("Verifying payment…")}
              </p>
              <p className="mt-1.5 max-w-xs text-[12.5px] leading-relaxed text-slate-500">
                {t("Confirming TrxID {trx} with {brand}. This usually takes a few seconds — please keep this page open.", {
                  trx: session.trx_id,
                  brand: brandName,
                })}
              </p>
              <div className="mt-5 rounded-lg bg-sunken px-3 py-1.5 font-mono text-[11px] text-slate-500">
                {t("Ref: {ref}", { ref: session.reference })}
              </div>
              {session.redirect_url?.trim() && (
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleCancel}
                  className="mt-4 cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {cancelling ? t("Returning…") : t("Return to {merchant} (keeps pending)", { merchant: merchantName })}
                </button>
              )}
            </div>
          ) : session.status === "completed" ? (
            /* Completed + Auto-Redirect State */
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-4 ring-emerald-100">
                <Icon.Check width={26} height={26} />
              </div>
              <p className="text-[17px] font-bold text-slate-900">
                {t("Payment successful!")}
              </p>
              <p className="mt-1 text-[13px] text-slate-500">
                {t("{amount} verified", { amount: `৳${session.amount.toLocaleString()}` })} · TrxID{" "}
                <span className="font-mono font-semibold text-slate-800">{session.trx_id}</span>
              </p>
              {closeBlocked ? (
                <p className="mt-5 text-[12.5px] font-medium text-slate-600">
                  {t("Payment complete — you can now close this window.")}
                </p>
              ) : (
                <div className="mt-5 flex flex-col items-center gap-2">
                  <p className="text-[12px] text-brand-600">
                    {session.success_url?.trim() || session.redirect_url?.trim()
                      ? t("Returning to {merchant} in {sec}s…", { merchant: merchantName, sec: closeSec })
                      : t("This window will close in {sec}s…", { sec: closeSec })}
                  </p>
                  <button
                    type="button"
                    onClick={finishCheckout}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {session.success_url?.trim() || session.redirect_url?.trim()
                      ? t("Continue now")
                      : t("Close now")}
                  </button>
                </div>
              )}
            </div>
          ) : session.status === "pending" ? (
            /* Timed Out / Pending State */
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600 ring-4 ring-amber-100">
                <Icon.Alert width={26} height={26} />
              </div>
              <p className="text-[17px] font-bold text-slate-900">
                {t("Time expired · Payment pending")}
              </p>
              <p className="mt-1 max-w-xs text-[13px] text-slate-500">
                {t("The checkout window closed because payment was not completed in time. This session is now marked as pending.")}
              </p>
              {session.trx_id && (
                <p className="mt-2 font-mono text-[12px] text-slate-500">
                  TrxID: {session.trx_id}
                </p>
              )}
              {closeBlocked ? (
                <p className="mt-5 text-[12.5px] font-medium text-slate-600">
                  {t("Session pending — you can now close this window.")}
                </p>
              ) : (
                <div className="mt-5 flex flex-col items-center gap-2">
                  <p className="text-[12px] text-amber-700">
                    {session.redirect_url?.trim()
                      ? t("Returning to {merchant} in {sec}s…", { merchant: merchantName, sec: closeSec })
                      : t("This window will close in {sec}s…", { sec: closeSec })}
                  </p>
                  <button
                    type="button"
                    onClick={finishCheckout}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {session.redirect_url?.trim() ? t("Continue now") : t("Close now")}
                  </button>
                </div>
              )}
            </div>
          ) : session.status === "cancelled" ? (
            /* Cancelled State */
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-600 ring-4 ring-slate-200/70">
                <Icon.Alert width={26} height={26} />
              </div>
              <p className="text-[17px] font-bold text-slate-900">
                {t("Payment cancelled")}
              </p>
              <p className="mt-1.5 max-w-[300px] text-[13px] leading-relaxed text-slate-500">
                {t("This payment was cancelled. No funds were moved.")}
              </p>
              {closeBlocked ? (
                <p className="mt-5 text-[12.5px] font-medium text-slate-600">
                  {t("Cancelled — you can close this window.")}
                </p>
              ) : (
                <div className="mt-5 flex flex-col items-center gap-2">
                  <p className="text-[12px] text-slate-500">
                    {session.redirect_url?.trim()
                      ? t("Returning to {merchant} in {sec}s…", { merchant: merchantName, sec: closeSec })
                      : t("This window will close in {sec}s…", { sec: closeSec })}
                  </p>
                  <button
                    type="button"
                    onClick={finishCheckout}
                    className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {session.redirect_url?.trim() ? t("Return to {merchant} now", { merchant: merchantName }) : t("Close now")}
                  </button>
                </div>
              )}
            </div>
          ) : session.status === "failed" ? (
            /* Failed / Rejected State */
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600 ring-4 ring-rose-100">
                <Icon.Alert width={26} height={26} />
              </div>
              <p className="text-[17px] font-bold text-slate-900">
                {t("Payment rejected")}
              </p>
              <p className="mt-1 text-[13px] text-slate-500">
                {t("We could not verify this payment, or it was rejected.")}
              </p>
              {session.trx_id && (
                <p className="mt-2 font-mono text-[12px] text-slate-500">
                  TrxID: {session.trx_id}
                </p>
              )}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTrxId("");
                    setSubmitErr(null);
                    setSession({ ...session, status: "initiated" });
                  }}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {t("Try again with the correct TrxID")}
                </button>
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleCancel}
                  className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-[13px] font-semibold text-rose-700 hover:bg-rose-100"
                >
                  {t("Cancel payment")}
                </button>
              </div>
            </div>
          ) : (
            /* Initiated Checkout Form */
            <>
              <div className="wallet-band border-b border-line-soft bg-sunken/50 px-6 py-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="wallet-text text-[11.5px] font-medium text-slate-500">
                      {t("Pay to {merchant}", { merchant: merchantName })}
                    </p>
                    <p className="wallet-text tnum mt-0.5 text-[28px] font-bold tracking-[-0.02em] text-slate-900">
                      ৳{session.amount.toLocaleString()}
                    </p>
                  </div>
                  {ch && (
                    <div className="flex flex-col items-end">
                      {hasLogo && <WalletLogo method={methodKey} className="h-14 w-14" />}
                      <p className="wallet-text mt-1 text-[11px] font-semibold text-slate-500">
                        {t(ch.label)} · {t(mfsTypeLabel(session.mfs_type))}
                      </p>
                    </div>
                  )}
                </div>
                {session.note && (
                  <p className="wallet-text mt-2 truncate text-[12px] text-slate-500">
                    {session.note}
                  </p>
                )}
              </div>

              {(!session.method_locked && choosingMethod) || !session.method || !session.mfs_number ? (
                <div className="space-y-4 p-6">
                  <div className="flex items-center justify-between">
                    <p className="text-[12.5px] font-semibold text-slate-800">
                      {t("Select payment method & account type")}
                    </p>
                    <span className="text-[11px] text-slate-400">{t("Instant round-robin")}</span>
                  </div>

                  {selectingChannel ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-line bg-sunken/40 py-10 text-center">
                      <span className="h-7 w-7 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
                      <p className="text-[12.5px] font-medium text-slate-600">
                        {t("Assigning {method} receiving number…", {
                          method: selectingChannel
                            .split(":")
                            .map((part, i) => t(i === 0 ? CHANNEL_STYLE[part]?.label ?? part : mfsTypeLabel(part)))
                            .join(" · "),
                        })}
                      </p>
                    </div>
                  ) : availableChannels.length === 0 ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-center text-[12.5px] text-amber-800">
                      {t("No online MFS channels are available right now. Please try again shortly.")}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {(["bkash", "nagad", "rocket"] as const).map((m) => {
                        const list = availableChannels.filter((c) => c.method === m);
                        if (list.length === 0) return null;
                        const st = CHANNEL_STYLE[m];
                        return (
                          <div
                            key={m}
                            style={CHANNEL_THEME[m]}
                            className="rounded-xl border border-line bg-white p-3.5 transition-colors hover:border-slate-300"
                          >
                            <div className="mb-2.5 flex items-center justify-between">
                              <span className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
                                <WalletLogo method={m} className="h-10 w-10" />
                                {t(st.label)}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                {t("{count} online", { count: list.reduce((acc, c) => acc + c.available, 0) })}
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              {list.map((c) => (
                                <button
                                  key={`${c.method}-${c.mfs_type}`}
                                  type="button"
                                  onClick={() => selectChannel(c.method, c.mfs_type)}
                                  className="cursor-pointer rounded-lg border border-line bg-sunken/50 px-2.5 py-2 text-center text-[12px] font-semibold text-slate-700 transition-all hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700"
                                >
                                  {t(mfsTypeLabel(c.mfs_type))}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {selectErr && (
                    <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700">
                      {t(selectErr)}
                    </div>
                  )}

                  <Button
                    type="button"
                    variant="secondary"
                    loading={cancelling}
                    onClick={handleCancel}
                    className="w-full"
                  >
                    {t("Cancel payment")}
                  </Button>
                </div>
              ) : (
              <form onSubmit={handleSubmit} className="space-y-4 p-6">
                {session.mfs_number && (
                  <div className="wallet-box rounded-xl border border-line bg-sunken/40 p-4">
                    <p className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-2.5 py-1 text-[12px] font-bold uppercase tracking-wide text-amber-900 ring-1 ring-inset ring-amber-300/80">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                      {t(
                        session.mfs_type?.toLowerCase() === "agent"
                          ? "Cash out to this {method} number"
                          : session.mfs_type?.toLowerCase() === "personal"
                            ? "Send money to this {method} number"
                            : session.mfs_type?.toLowerCase() === "merchant"
                              ? "Make payment to this {method} number"
                              : "Send money / cash-in to this {method} number",
                        { method: methodLabel }
                      )}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="font-mono text-[18px] font-bold tracking-wide text-slate-900">
                        {session.mfs_number}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        icon={<Icon.Copy width={13} height={13} />}
                        onClick={copyNumber}
                      >
                        {copiedNum ? t("Copied") : t("Copy")}
                      </Button>
                    </div>
                  </div>
                )}

                <Field
                  label={t("Transaction ID (TrxID)")}
                  hint={session.test_mode ? t("Success: TRXSUCCESS · Pending: TRXPENDING · Reject: TRXFAIL") : undefined}
                  required
                >
                  <Input
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    placeholder={t(session.test_mode ? "TRXSUCCESS, TRXPENDING, or TRXFAIL" : "e.g. TRX987654321")}
                    className="font-mono uppercase focus:shadow-brand-500/15"
                  />
                </Field>

                {session.test_mode && (
                  <div className="wallet-box flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11.5px] text-amber-900">
                    <span>{t("Test TrxIDs:")}</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTrxId("TRXSUCCESS")}
                        className="cursor-pointer rounded bg-emerald-100 px-2 py-0.5 font-mono font-semibold text-emerald-800 hover:bg-emerald-200"
                      >
                        TRXSUCCESS
                      </button>
                      <button
                        type="button"
                        onClick={() => setTrxId("TRXPENDING")}
                        className="cursor-pointer rounded bg-amber-200/80 px-2 py-0.5 font-mono font-semibold text-amber-900 hover:bg-amber-300/80"
                      >
                        TRXPENDING
                      </button>
                      <button
                        type="button"
                        onClick={() => setTrxId("TRXFAIL")}
                        className="cursor-pointer rounded bg-rose-100 px-2 py-0.5 font-mono font-semibold text-rose-800 hover:bg-rose-200"
                      >
                        TRXFAIL
                      </button>
                    </div>
                  </div>
                )}

                {submitErr && (
                  <p className="wallet-error text-[12.5px] font-medium text-rose-600">{t(submitErr)}</p>
                )}

                <div className="space-y-2">
                  <Button
                    type="submit"
                    variant="primary"
                    loading={submitting}
                    className="wallet-btn w-full"
                  >
                    {t("Verify & Submit Payment")}
                  </Button>
                  <div className={cn("grid gap-2", !session.method_locked && availableChannels.length > 0 ? "grid-cols-2" : "grid-cols-1")}>
                    {!session.method_locked && availableChannels.length > 0 && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setChoosingMethod(true)}
                        className="wallet-btn-outline w-full"
                      >
                        {t("Back")}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      loading={cancelling}
                      onClick={handleCancel}
                      className="wallet-btn-outline w-full border border-rose-200 text-rose-700 hover:bg-rose-50"
                    >
                      {t("Cancel payment")}
                    </Button>
                  </div>
                </div>

                <p className="wallet-text text-center font-mono text-[11px] text-slate-400">
                  {t("Ref: {ref}", { ref: session.reference })}
                </p>
              </form>
              )}
            </>
          )}
        </Card>

        {brand?.footer_text && (
          <p className="text-center text-[11.5px] text-slate-400">{brand.footer_text}</p>
        )}
      </div>
    </div>
  );
}

export default function HostedCheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-canvas">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
        </div>
      }
    >
      <HostedCheckoutInner />
    </Suspense>
  );
}
