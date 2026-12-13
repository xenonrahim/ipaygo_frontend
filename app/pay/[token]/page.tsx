"use client";

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useParams, useRouter } from "next/navigation";
import { useGetBrandSettingsQuery } from "@/store/apiSlice";
import { Icon, Logo } from "@/components/ui/Icons";
import { Badge, Button, Card, Field, Input } from "@/components/ui/primitives";
import { cn, mfsTypeLabel } from "@/lib/cn";
import { useInspectGuard } from "@/lib/useInspectGuard";

interface PaymentSession {
  id: number;
  token: string;
  merchant_id: number;
  merchant_name: string;
  reference: string;
  amount: number;
  method: string;
  mfs_type: string;
  mfs_number: string;
  note: string;
  redirect_url: string;
  trx_id: string;
  status: "initiated" | "verifying" | "completed" | "failed";
  test_mode: boolean;
}

const noopSubscribe = () => () => {};

/** Seconds shown before the checkout returns to the merchant or closes. */
const AUTO_CLOSE_SECONDS = 5;

const CHANNEL_STYLE: Record<string, { label: string; cls: string; dot: string }> = {
  bkash: { label: "bKash", cls: "bg-pink-50 text-pink-700 ring-pink-600/15", dot: "bg-pink-500" },
  nagad: { label: "Nagad", cls: "bg-orange-50 text-orange-700 ring-orange-600/15", dot: "bg-orange-500" },
  rocket: { label: "Rocket", cls: "bg-purple-50 text-purple-700 ring-purple-600/15", dot: "bg-purple-500" },
};

function HostedCheckoutInner() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params?.token ?? "";

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8080";

  const [session, setSession] = useState<PaymentSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [trxId, setTrxId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const { data: brandData } = useGetBrandSettingsQuery();
  // Brand settings come from a client-side cache the server render does not
  // have; using them only after mount keeps server and client HTML identical
  // (the mismatch raised a hydration error and the Next.js "Issue" badge).
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const brand = mounted ? brandData?.brand : undefined;
  const [copiedNum, setCopiedNum] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [closeIn, setCloseIn] = useState<number | null>(null);
  const [closeBlocked, setCloseBlocked] = useState(false);
  const brandName = brand?.brand_name?.trim() || "New Gateway";

  // Customer-facing page: no right-click / DevTools shortcuts.
  useInspectGuard();

  // Tab title follows the payment state.
  useEffect(() => {
    if (!session) {
      document.title = `Checkout · ${brandName}`;
      return;
    }
    const amount = `৳${session.amount.toLocaleString()}`;
    document.title =
      session.status === "completed"
        ? `Payment successful · ${brandName}`
        : session.status === "failed"
          ? `Payment failed · ${brandName}`
          : session.status === "verifying"
            ? `Verifying ${amount} · ${brandName}`
            : `Pay ${amount} · ${brandName}`;
  }, [session, brandName]);

  // Load initial payment session
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetch(`${apiBase}/api/payments/session/${encodeURIComponent(token)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Payment link is invalid or expired.");
        return res.json();
      })
      .then((data: { session: PaymentSession }) => {
        if (cancelled) return;
        setSession(data.session);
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
          };
          if (msg.status) {
            setSession((prev) =>
              prev
                ? {
                    ...prev,
                    status: msg.status!,
                    trx_id: msg.trx_id ?? prev.trx_id,
                    redirect_url: msg.redirect_url ?? prev.redirect_url,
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
        .then((data: { session?: PaymentSession } | null) => {
          if (data?.session) setSession(data.session);
        })
        .catch(() => {});
    }, 3000);
    return () => clearInterval(id);
  }, [token, apiBase, session?.status]);

  // Tell an embedding merchant page (iframe) or the opener (popup) about the
  // final result, so it can react without polling.
  useEffect(() => {
    if (!session || (session.status !== "completed" && session.status !== "failed")) return;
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

  const finishCheckout = () => {
    const target = session?.redirect_url?.trim();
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

  // Auto close: after a successful payment, count down and then return to the
  // merchant's redirect URL, or close the window when there is none.
  const isCompleted = session?.status === "completed";
  useEffect(() => {
    if (!isCompleted) return;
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
  }, [isCompleted]);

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
          body: JSON.stringify({ trx_id: trxId.trim() }),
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
    ? CHANNEL_STYLE[session.method.toLowerCase()] ?? {
        label: session.method,
        cls: "bg-slate-100 text-slate-700 ring-slate-500/15",
        dot: "bg-slate-400",
      }
    : null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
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
                Secure MFS Checkout
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {session?.test_mode && (
              <Badge className="bg-amber-50 text-amber-700 ring-amber-600/15">
                Test Mode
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

        <Card className="overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
              <p className="text-[13px] font-medium text-slate-500">
                Loading payment session…
              </p>
            </div>
          ) : loadErr || !session ? (
            <div className="px-6 py-12 text-center">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                <Icon.Alert width={20} height={20} />
              </div>
              <p className="text-[15px] font-semibold text-slate-900">
                Invalid payment link
              </p>
              <p className="mt-1 text-[12.5px] text-slate-500">
                {loadErr ?? "This checkout session does not exist."}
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
                Verifying payment…
              </p>
              <p className="mt-1.5 max-w-xs text-[12.5px] leading-relaxed text-slate-500">
                Confirming TrxID <span className="font-mono font-semibold text-slate-800">{session.trx_id}</span> with {brandName}. This usually takes a few seconds — please keep this page open.
              </p>
              <div className="mt-5 rounded-lg bg-sunken px-3 py-1.5 font-mono text-[11px] text-slate-500">
                Ref: {session.reference}
              </div>
            </div>
          ) : session.status === "completed" ? (
            /* Completed + Auto-Redirect State */
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-4 ring-emerald-100">
                <Icon.Check width={26} height={26} />
              </div>
              <p className="text-[17px] font-bold text-slate-900">
                Payment successful!
              </p>
              <p className="mt-1 text-[13px] text-slate-500">
                ৳{session.amount.toLocaleString()} verified · TrxID{" "}
                <span className="font-mono font-semibold text-slate-800">{session.trx_id}</span>
              </p>
              {closeBlocked ? (
                <p className="mt-5 text-[12.5px] font-medium text-slate-600">
                  Payment complete — you can now close this window.
                </p>
              ) : (
                <div className="mt-5 flex flex-col items-center gap-2">
                  <p className="text-[12px] text-brand-600">
                    {session.redirect_url?.trim()
                      ? `Returning to ${session.merchant_name || "the merchant"} in ${closeIn ?? AUTO_CLOSE_SECONDS}s…`
                      : `This window will close in ${closeIn ?? AUTO_CLOSE_SECONDS}s…`}
                  </p>
                  <button
                    type="button"
                    onClick={finishCheckout}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {session.redirect_url?.trim() ? "Continue now" : "Close now"}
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
                Payment failed
              </p>
              <p className="mt-1 text-[13px] text-slate-500">
                We could not verify this payment, or it was rejected.
              </p>
              {session.trx_id && (
                <p className="mt-2 font-mono text-[12px] text-slate-500">
                  TrxID: {session.trx_id}
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  setTrxId("");
                  setSubmitErr(null);
                  setSession({ ...session, status: "initiated" });
                }}
                className="mt-5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                Try again with the correct TrxID
              </button>
            </div>
          ) : (
            /* Initiated Checkout Form */
            <>
              <div className="border-b border-line-soft bg-sunken/50 px-6 py-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11.5px] font-medium text-slate-500">
                      Pay to {session.merchant_name || "Merchant"}
                    </p>
                    <p className="tnum mt-0.5 text-[28px] font-bold tracking-[-0.02em] text-slate-900">
                      ৳{session.amount.toLocaleString()}
                    </p>
                  </div>
                  {ch && (
                    <div className="text-right">
                      <Badge className={ch.cls} dot={ch.dot}>
                        {ch.label}
                      </Badge>
                      <p className="mt-1 text-[11px] font-semibold text-slate-500">
                        {mfsTypeLabel(session.mfs_type)}
                      </p>
                    </div>
                  )}
                </div>
                {session.note && (
                  <p className="mt-2 truncate text-[12px] text-slate-500">
                    {session.note}
                  </p>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 p-6">
                {session.mfs_number && (
                  <div className="rounded-xl border border-line bg-sunken/40 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Send money / cash-in to this {ch?.label} number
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
                        {copiedNum ? "Copied" : "Copy"}
                      </Button>
                    </div>
                  </div>
                )}

                <Field
                  label="Transaction ID (TrxID)"
                  hint={session.test_mode ? "any test TrxID works" : undefined}
                  required
                >
                  <Input
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    placeholder="e.g. TRX987654321"
                    className="font-mono uppercase"
                  />
                </Field>

                {submitErr && (
                  <p className="text-[12.5px] font-medium text-rose-600">{submitErr}</p>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  loading={submitting}
                  className="w-full"
                >
                  Verify &amp; Submit Payment
                </Button>

                <p className="text-center font-mono text-[11px] text-slate-400">
                  Ref: {session.reference}
                </p>
              </form>
            </>
          )}
        </Card>

        {(brand?.support_email || brand?.support_phone || brand?.footer_text) && (
          <div className="space-y-1 text-center text-[11.5px] text-slate-400">
            {(brand?.support_email || brand?.support_phone) && (
              <p>
                Support: {[brand?.support_email, brand?.support_phone].filter(Boolean).join(" · ")}
              </p>
            )}
            {brand?.footer_text && <p>{brand.footer_text}</p>}
          </div>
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
