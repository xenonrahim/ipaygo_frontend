"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useAppSelector } from "@/store/hooks";
import type { MFSProvider, MFSType } from "@/store/apiSlice";
import { useBrand } from "@/lib/useBrand";
import { Icon, Logo } from "@/components/ui/Icons";
const GatewayCheckoutModal = dynamic(() => import("@/components/ui/GatewayCheckoutModal").then((m) => m.GatewayCheckoutModal), { ssr: false });
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Select,
} from "@/components/ui/primitives";

function makeUniqueRef() {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `REF-${Date.now().toString().slice(-6)}-${rand}`;
}

export default function DemoPaymentPage() {
  const { token, hydrated } = useAppSelector((s) => s.auth);
  const { brand, isLoading: brandLoading } = useBrand();

  const [demoAmount, setDemoAmount] = useState("1100");
  const [demoMethod, setDemoMethod] = useState<MFSProvider>("bkash");
  const [demoType, setDemoType] = useState<MFSType>("agent");
  const [demoReference, setDemoReference] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      setDemoReference((prev) => prev || makeUniqueRef());
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const [demoNote, setDemoNote] = useState("Public Demo Checkout");
  const [demoRedirectUrl, setDemoRedirectUrl] = useState("/demo");
  const [demoErr, setDemoErr] = useState<string | null>(null);
  const [demoIframePath, setDemoIframePath] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [initiatingDemo, setInitiatingDemo] = useState(false);
  const [responseJson, setResponseJson] = useState<string | null>(null);
  const [responseStatus, setResponseStatus] = useState<number | null>(null);
  const [copiedBlock, setCopiedBlock] = useState<"req" | "res" | null>(null);

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8080";

  const requestPayload = {
    amount: Number(demoAmount) || 0,
    method: demoMethod,
    mfs_type: demoType,
    reference: demoReference.trim(),
    note: demoNote.trim() || "Public Demo Checkout",
    redirect_url: demoRedirectUrl.trim() || "/demo",
    success_url: demoRedirectUrl.trim() || "/demo",
    timeout_seconds: 600,
  };
  const requestJson = JSON.stringify(requestPayload, null, 2);

  function copyText(kind: "req" | "res", text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedBlock(kind);
    setTimeout(() => setCopiedBlock(null), 1600);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setDemoErr(null);
    const amt = Number(demoAmount);
    if (!demoAmount.trim() || !Number.isInteger(amt) || amt < 1) {
      setDemoErr("Enter a valid whole number amount (no decimals).");
      return;
    }
    if (!demoReference.trim()) {
      setDemoErr("Unique reference number is required.");
      return;
    }
    setDemoIframePath(null);
    setResponseJson(null);
    setResponseStatus(null);
    setInitiatingDemo(true);
    try {
      const res = await fetch(`${apiBase}/api/payments/demo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestPayload),
      });
      const data = (await res.json()) as {
        payment_path?: string;
        error?: string;
      };
      setResponseStatus(res.status);
      setResponseJson(JSON.stringify(data, null, 2));
      if (!res.ok || !data.payment_path) {
        throw new Error(data.error || "Could not initiate demo payment.");
      }
      setDemoIframePath(data.payment_path);
      setModalOpen(true);
    } catch (err: unknown) {
      setDemoErr(
        err instanceof Error ? err.message : "Could not initiate demo payment."
      );
    } finally {
      setInitiatingDemo(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-slate-900">
      {/* Top Public Navigation */}
      <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            {brand?.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={brand.logo_url}
                alt={brand.brand_name || "Brand"}
                className="h-8 w-8 rounded-[9px] border border-line bg-white object-contain p-0.5"
              />
            ) : brandLoading ? (
              <span className="h-8 w-8 rounded-[9px] bg-slate-100" />
            ) : (
              <Logo className="h-8 w-8 rounded-[9px]" />
            )}
            <div className="leading-none">
              <span className="block text-[15px] font-semibold tracking-[-0.02em] text-slate-900">
                {brand?.brand_name || (brandLoading ? "\u00A0" : "New Gateway")}
              </span>
              <span className="mt-0.5 block text-[11px] font-medium text-slate-400">
                {brand?.tagline || (brandLoading ? "\u00A0" : "Payment Infrastructure")}
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-[13.5px] font-medium text-slate-600 md:flex">
            <Link href="/#features" className="transition-colors hover:text-slate-900">
              Platform
            </Link>
            <Link href="/#channels" className="transition-colors hover:text-slate-900">
              Channels
            </Link>
            <Link href="/demo" className="font-semibold text-brand-600">
              Demo Payment
            </Link>
            <Link href="/docs" className="transition-colors hover:text-brand-600">
              Developers
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            {hydrated && token ? (
              <Link href="/overview">
                <Button variant="primary" size="sm">
                  Open Console
                  <Icon.ChevronRight width={14} height={14} />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link href="/login">
                  <Button variant="primary" size="sm">
                    Get started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Demo Checkout Section */}
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge
              className="mb-3 bg-brand-50 text-brand-700 ring-brand-600/15"
              dot="bg-brand-600"
            >
              Public Sandbox · No Login Required
            </Badge>
            <h1 className="text-[24px] font-bold tracking-[-0.025em] text-slate-900 sm:text-[30px]">
              Demo Payment Checkout
            </h1>
            <p className="mt-1.5 text-[14px] text-slate-500">
              Create a sandbox MFS payment session and test the live hosted checkout flow without signing in.
            </p>
          </div>
          <Link href="/">
            <Button variant="ghost" size="sm">
              ← Back to Home
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Demo Form */}
          <Card className="lg:col-span-5">
            <CardHeader
              title="Payment Details"
              subtitle="Choose an amount and MFS channel to launch the checkout modal"
            />
            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              <Field label="Amount (BDT)" required>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  value={demoAmount}
                  onKeyDown={(e) => {
                    if ([".", ",", "-", "+", "e", "E"].includes(e.key)) e.preventDefault();
                  }}
                  onChange={(e) => setDemoAmount(e.target.value.replace(/[^\d]/g, ""))}
                  placeholder="1100"
                  className="font-mono text-[15px] font-semibold"
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="MFS Channel" required>
                  <Select
                    value={demoMethod}
                    onChange={(e) => setDemoMethod(e.target.value as MFSProvider)}
                  >
                    <option value="bkash">bKash</option>
                    <option value="nagad">Nagad</option>
                    <option value="rocket">Rocket</option>
                  </Select>
                </Field>
                <Field label="Channel Type" required>
                  <Select
                    value={demoType}
                    onChange={(e) => setDemoType(e.target.value as MFSType)}
                  >
                    <option value="personal">Personal</option>
                    <option value="merchant">Merchant</option>
                    <option value="agent">Agent</option>
                  </Select>
                </Field>
              </div>

              <Field label="Unique Reference Number" required>
                <div className="flex items-center gap-2">
                  <Input
                    value={demoReference}
                    onChange={(e) => setDemoReference(e.target.value)}
                    placeholder="REF-123456-ABCDE"
                    className="font-mono"
                    required
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setDemoReference(makeUniqueRef())}
                    className="shrink-0"
                  >
                    Generate
                  </Button>
                </div>
              </Field>

              <Field label="Order / Reference Note" hint="optional">
                <Input
                  value={demoNote}
                  onChange={(e) => setDemoNote(e.target.value)}
                  placeholder="Public Demo Checkout"
                />
              </Field>

              <Field label="Redirect URL" hint="optional · where checkout returns after payment">
                <Input
                  value={demoRedirectUrl}
                  onChange={(e) => setDemoRedirectUrl(e.target.value)}
                  placeholder="/demo or https://yoursite.com/success"
                />
              </Field>

              {demoErr && (
                <p className="text-[12.5px] font-medium text-rose-600">{demoErr}</p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                {demoIframePath && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setModalOpen(true)}
                  >
                    Reopen Checkout
                  </Button>
                )}
                <Button type="submit" variant="primary" loading={initiatingDemo}>
                  Launch Demo Checkout
                </Button>
              </div>
            </form>
          </Card>

          {/* Right: Request Body & Response Inspector */}
          <Card className="flex flex-col lg:col-span-7">
            <CardHeader
              title="API Request & Response"
              subtitle="Live JSON payload and response from POST /api/payments/demo"
              action={
                responseStatus !== null ? (
                  <Badge
                    className={
                      responseStatus >= 200 && responseStatus < 300
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                        : "bg-rose-50 text-rose-700 ring-rose-600/15"
                    }
                  >
                    HTTP {responseStatus}
                  </Badge>
                ) : (
                  <Badge className="bg-slate-100 text-slate-600 ring-slate-500/15">
                    Ready
                  </Badge>
                )
              }
            />
            <div className="flex-1 space-y-4 p-5">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-slate-700">
                    <span className="rounded bg-brand-50 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-brand-700">
                      POST
                    </span>
                    <span className="font-mono text-slate-600">/api/payments/demo</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    icon={<Icon.Copy width={13} height={13} />}
                    onClick={() => copyText("req", requestJson)}
                  >
                    {copiedBlock === "req" ? "Copied" : "Copy"}
                  </Button>
                </div>
                <div className="h-scroll overflow-x-auto rounded-xl bg-slate-900 p-3.5 text-[12px] leading-relaxed text-sky-300">
                  <pre className="font-mono whitespace-pre">{requestJson}</pre>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-slate-700">
                    Response Body
                  </span>
                  {responseJson && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      icon={<Icon.Copy width={13} height={13} />}
                      onClick={() => copyText("res", responseJson)}
                    >
                      {copiedBlock === "res" ? "Copied" : "Copy"}
                    </Button>
                  )}
                </div>
                {initiatingDemo ? (
                  <div className="flex h-[200px] items-center justify-center gap-2.5 rounded-xl border border-line bg-slate-900 text-[12.5px] text-slate-300">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
                    Sending request to gateway…
                  </div>
                ) : responseJson ? (
                  <div className="h-scroll max-h-[280px] overflow-auto rounded-xl bg-slate-900 p-3.5 text-[12px] leading-relaxed text-emerald-300">
                    <pre className="font-mono whitespace-pre">{responseJson}</pre>
                  </div>
                ) : (
                  <div className="flex h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-line bg-canvas/60 px-4 text-center">
                    <p className="text-[13px] font-medium text-slate-700">
                      No response yet
                    </p>
                    <p className="mt-1 text-[12px] text-slate-500">
                      Click <span className="font-medium text-slate-700">Launch Demo Checkout</span> to send the request, view the JSON response here, and open the checkout modal.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </main>

      <GatewayCheckoutModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        paymentPath={demoIframePath}
        loading={initiatingDemo}
        error={demoErr}
        title="Hosted Gateway Checkout"
        subtitle="Submit any demo TrxID below to see real-time WebSocket verification"
      />
    </div>
  );
}
