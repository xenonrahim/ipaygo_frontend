"use client";

import { useState } from "react";
import Link from "next/link";
import { useAppSelector } from "@/store/hooks";
import { Icon, Logo } from "@/components/ui/Icons";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

type DocMode = "direct" | "h2h";
type DocAction =
  | "hosted_initiate"
  | "h2h_methods"
  | "h2h_initiate"
  | "h2h_submit"
  | "h2h_status"
  | "h2h_withdraw"
  | "h2h_txn_status"
  | "payment"
  | "balance"
  | "withdraw"
  | "txn_status";
type DocLang = "curl" | "node" | "php";

interface EndpointDef {
  id: DocAction;
  mode: DocMode;
  method: "GET" | "POST";
  path: string;
  title: string;
  summary: string;
  params: ParamDef[];
  body?: Record<string, unknown>;
  response: Record<string, unknown>;
}

interface ParamDef {
  name: string;
  type: string;
  required: boolean;
  desc: string;
}

const ENDPOINTS: EndpointDef[] = [
  {
    id: "hosted_initiate",
    mode: "direct",
    method: "POST",
    path: "/api/h2h/payments/initiate",
    title: "Hosted Page: Create session",
    summary:
      "Universal Hosted Checkout: Create a payment session using your X-API-Key and redirect or iframe-embed the returned payment_path (/pay/{token}) in your merchant panel. Fails with 422 if no online MFS SIM is ready.",
    params: [
      { name: "amount", type: "number", required: true, desc: "Whole number amount in BDT (must be >= 1)." },
      { name: "method", type: "string", required: true, desc: "MFS channel: bkash, nagad, or rocket." },
      { name: "mfs_type", type: "string", required: false, desc: "Channel type: personal, merchant, or agent." },
      { name: "reference", type: "string", required: false, desc: "Unique merchant order reference." },
      { name: "note", type: "string", required: false, desc: "Order note or customer description." },
      { name: "redirect_url", type: "string", required: false, desc: "URL to redirect customer if checkout closes or times out." },
      { name: "success_url", type: "string", required: false, desc: "URL hit via server POST and redirected to when payment succeeds." },
      { name: "timeout_seconds", type: "number", required: false, desc: "Checkout timer in seconds (30–3600, default 600). Marks session pending on expiry." },
    ],
    body: {
      amount: 1100,
      method: "bkash",
      mfs_type: "agent",
      reference: "ORDER-1001",
      note: "Order #1001",
      redirect_url: "https://yoursite.com/payment/return",
      success_url: "https://yoursite.com/payment/success",
      timeout_seconds: 600,
    },
    response: {
      ok: true,
      payment: {
        token: "pay_9f8a7b6c5d4e",
        reference: "ORDER-1001",
        amount: 1100,
        method: "bkash",
        mfs_type: "agent",
        mfs_number: "017XXXXXXXX",
        status: "initiated",
        test_mode: false,
        payment_path: "/pay/pay_9f8a7b6c5d4e",
      },
    },
  },
  {
    id: "h2h_methods",
    mode: "h2h",
    method: "GET",
    path: "/api/h2h/methods",
    title: "H2H: Available methods & numbers",
    summary:
      "Host-to-Host Step 1: Fetch currently online MFS channels (bkash, nagad, rocket) along with their active online SIM numbers before creating a payment.",
    params: [],
    response: {
      ok: true,
      methods: [
        {
          method: "bkash",
          mfs_type: "agent",
          numbers: ["017XXXXXXXX"],
          available: 1,
        },
        {
          method: "nagad",
          mfs_type: "personal",
          numbers: ["018XXXXXXXX"],
          available: 1,
        },
      ],
    },
  },
  {
    id: "h2h_initiate",
    mode: "h2h",
    method: "POST",
    path: "/api/h2h/payments/initiate",
    title: "H2H: Initiate payment",
    summary:
      "Host-to-Host Step 2: Create a payment session for the selected method (optionally pass mfs_number from /api/h2h/methods) and receive JSON data to render on your own UI. Fails with 422 if no online MFS SIM is ready.",
    params: [
      { name: "amount", type: "number", required: true, desc: "Whole number amount in BDT (must be >= 1)." },
      { name: "method", type: "string", required: true, desc: "MFS channel: bkash, nagad, or rocket." },
      { name: "mfs_type", type: "string", required: false, desc: "Channel type: personal, merchant, or agent." },
      { name: "mfs_number", type: "string", required: false, desc: "Optional specific online number from GET /api/h2h/methods." },
      { name: "reference", type: "string", required: false, desc: "Unique merchant order reference." },
      { name: "note", type: "string", required: false, desc: "Order note or customer description." },
    ],
    body: {
      amount: 1100,
      method: "bkash",
      mfs_type: "agent",
      reference: "ORDER-1001",
      note: "Order #1001",
    },
    response: {
      ok: true,
      payment: {
        token: "pay_9f8a7b6c5d4e",
        reference: "ORDER-1001",
        amount: 1100,
        method: "bkash",
        mfs_type: "agent",
        mfs_number: "017XXXXXXXX",
        status: "initiated",
        test_mode: false,
        merchant_name: "Acme Merchant",
        payment_path: "/pay/pay_9f8a7b6c5d4e",
      },
    },
  },
  {
    id: "h2h_submit",
    mode: "h2h",
    method: "POST",
    path: "/api/h2h/payments/submit",
    title: "H2H: Submit TrxID",
    summary:
      "Host-to-Host: Submit the customer's MFS Transaction ID (TrxID) collected on your own UI to verify and complete the payment.",
    params: [
      { name: "token", type: "string", required: false, desc: "Payment token from initiate (required if reference is omitted)." },
      { name: "reference", type: "string", required: false, desc: "Payment reference (alternative to token)." },
      { name: "trx_id", type: "string", required: true, desc: "Customer's MFS Transaction ID (TrxID)." },
    ],
    body: {
      token: "pay_9f8a7b6c5d4e",
      trx_id: "TRX987654321",
    },
    response: {
      ok: true,
      payment: {
        token: "pay_9f8a7b6c5d4e",
        reference: "ORDER-1001",
        amount: 1100,
        method: "bkash",
        mfs_type: "agent",
        mfs_number: "017XXXXXXXX",
        status: "verifying",
        trx_id: "TRX987654321",
        test_mode: false,
      },
    },
  },
  {
    id: "h2h_status",
    mode: "h2h",
    method: "GET",
    path: "/api/h2h/payments/{token}",
    title: "H2H: Check status",
    summary:
      "Host-to-Host: Query live payment status and details by token or reference.",
    params: [],
    response: {
      ok: true,
      payment: {
        token: "pay_9f8a7b6c5d4e",
        reference: "ORDER-1001",
        amount: 1100,
        method: "bkash",
        mfs_type: "agent",
        mfs_number: "017XXXXXXXX",
        status: "completed",
        trx_id: "TRX987654321",
        test_mode: false,
      },
    },
  },
  {
    id: "h2h_withdraw",
    mode: "h2h",
    method: "POST",
    path: "/api/h2h/withdrawals",
    title: "H2H: Request withdrawal",
    summary:
      "Request an MFS payout (Personal = Send Money, Agent = Cash In). Returns immediately with status: \"processing\" while auto-payout and history verification run (or stays held if no online SIM is ready).",
    params: [
      { name: "amount", type: "number", required: true, desc: "Whole number payout amount in BDT." },
      { name: "method", type: "string", required: true, desc: "MFS channel: bkash, nagad, or rocket." },
      { name: "mfs_type", type: "string", required: false, desc: "Receiver type: personal (default) or agent." },
      { name: "mfs_number", type: "string", required: true, desc: "Receiver mobile money number." },
      { name: "note", type: "string", required: false, desc: "Internal payout reference." },
    ],
    body: {
      amount: 2500,
      method: "bkash",
      mfs_type: "personal",
      mfs_number: "01711111111",
      note: "Payout #509",
    },
    response: {
      ok: true,
      balance: 46000,
      held: 2537.5,
      transaction: {
        id: 1043,
        reference: "WDL-261213-000105",
        kind: "withdrawal",
        status: "processing",
        amount: 2500,
        charge_amount: 37.5,
        method: "bkash",
        mfs_type: "personal",
        mfs_number: "01711111111",
        created_at: "2026-12-13T15:30:00Z",
      },
    },
  },
  {
    id: "h2h_txn_status",
    mode: "h2h",
    method: "GET",
    path: "/api/h2h/transactions/{reference}",
    title: "H2H: Track withdrawal / txn status",
    summary:
      "Poll live status of any withdrawal or deposit by reference (processing → completed or rejected) after receiving the initial processing response.",
    params: [],
    response: {
      ok: true,
      transaction: {
        id: 1043,
        reference: "WDL-261213-000105",
        kind: "withdrawal",
        status: "completed",
        amount: 2500,
        charge_amount: 37.5,
        method: "bkash",
        mfs_type: "personal",
        mfs_number: "01711111111",
        review_note: "Auto-verified payout · TrxID: CJK9823410",
        settled_at: "2026-12-13T15:30:06Z",
      },
    },
  },
  {
    id: "payment",
    mode: "direct",
    method: "POST",
    path: "/api/users/{merchant_id}/deposit",
    title: "Create payment",
    summary:
      "Initiate a bKash, Nagad, or Rocket deposit request for a merchant account. Returns a unique reference and fee calculation.",
    params: [
      { name: "amount", type: "number", required: true, desc: "Payment amount in BDT (must be > 0)." },
      { name: "method", type: "string", required: true, desc: "MFS channel: bkash, nagad, or rocket." },
      { name: "mfs_type", type: "string", required: false, desc: "Channel type: personal, merchant, or agent." },
      { name: "mfs_number", type: "string", required: false, desc: "Customer or cash-point mobile number." },
      { name: "note", type: "string", required: false, desc: "Order reference or customer note." },
      { name: "draft", type: "boolean", required: false, desc: "If true, parks payment as draft without queuing." },
    ],
    body: {
      amount: 1100,
      method: "bkash",
      mfs_type: "agent",
      mfs_number: "01700000000",
      note: "INV-2026-001 · John Doe",
      draft: false,
    },
    response: {
      ok: true,
      transaction: {
        id: 1042,
        reference: "DEP-261212-000104",
        kind: "deposit",
        status: "pending",
        amount: 1100,
        method: "bkash",
        mfs_type: "agent",
        charge_amount: 16.5,
        created_at: "2026-12-12T14:30:00Z",
      },
    },
  },
  {
    id: "balance",
    mode: "direct",
    method: "GET",
    path: "/api/auth/me",
    title: "Check merchant balance",
    summary:
      "Retrieve the authenticated merchant's live settled balance, held funds, credit limit, and account status.",
    params: [],
    response: {
      user: {
        id: 12,
        name: "Acme Merchant",
        role: "merchant",
        balance: 48500,
        held: 1500,
        credit_limit: 10000,
        is_active: true,
      },
    },
  },
  {
    id: "withdraw",
    mode: "direct",
    method: "POST",
    path: "/api/users/{merchant_id}/withdraw",
    title: "Create payout / withdraw",
    summary:
      "Request a payout from your settled merchant balance to a registered bKash, Nagad, or Rocket number.",
    params: [
      { name: "amount", type: "number", required: true, desc: "Payout amount in BDT." },
      { name: "method", type: "string", required: true, desc: "MFS channel: bkash, nagad, or rocket." },
      { name: "mfs_type", type: "string", required: false, desc: "Channel type: personal, merchant, or agent." },
      { name: "mfs_number", type: "string", required: false, desc: "Destination mobile money number." },
      { name: "note", type: "string", required: false, desc: "Internal payout reference." },
    ],
    body: {
      amount: 2500,
      method: "nagad",
      mfs_type: "personal",
      mfs_number: "01800000000",
      note: "Payout #509",
    },
    response: {
      ok: true,
      transaction: {
        id: 1043,
        reference: "WDL-261212-000105",
        kind: "withdrawal",
        status: "processing",
        amount: 2500,
        charge_amount: 37.5,
        method: "nagad",
        mfs_type: "personal",
        mfs_number: "01800000000",
        created_at: "2026-12-12T14:32:00Z",
      },
    },
  },
  {
    id: "txn_status",
    mode: "direct",
    method: "GET",
    path: "/api/transactions?q={reference}",
    title: "Track withdrawal / txn status",
    summary:
      "Check live status of a withdrawal or deposit by reference (processing → completed / rejected) using your Bearer token.",
    params: [],
    response: {
      transactions: [
        {
          id: 1043,
          reference: "WDL-261212-000105",
          kind: "withdrawal",
          status: "completed",
          amount: 2500,
          charge_amount: 37.5,
          method: "nagad",
          mfs_type: "personal",
          mfs_number: "01800000000",
          review_note: "Auto-verified payout · TrxID: CJK9823410",
        },
      ],
    },
  },
];

const WEBHOOK_SAMPLE = `{
  "event": "deposit.completed",
  "delivered_at": "2026-12-12T14:30:00Z",
  "data": {
    "reference": "DEP-261212-000104",
    "merchant_id": 12,
    "amount": 1100,
    "charge_amount": 16.5,
    "method": "bkash",
    "mfs_type": "agent",
    "balance_after": 49583.5
  }
}`;

const ERROR_CODES = [
  { code: "200 / 201", label: "OK", desc: "Request succeeded and resource was returned or created." },
  { code: "400", label: "Bad Request", desc: "Missing required fields or invalid amount/channel format." },
  { code: "401", label: "Unauthorized", desc: "Invalid or missing Bearer token / client key." },
  { code: "403", label: "Forbidden", desc: "Account inactive, KYC unverified, or insufficient permissions." },
  { code: "422", label: "Unprocessable", desc: "No online MFS SIM is ready for the requested channel, or insufficient available balance for withdrawal." },
];

export default function PublicDevelopersPage() {
  const { token, hydrated } = useAppSelector((s) => s.auth);
  const [docMode, setDocMode] = useState<DocMode>("direct");
  const [docAction, setDocAction] = useState<DocAction>("hosted_initiate");
  const [docLang, setDocLang] = useState<DocLang>("curl");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleEndpoints = ENDPOINTS.filter((e) => e.mode === docMode);
  const activeEp = visibleEndpoints.find((e) => e.id === docAction) ?? visibleEndpoints[0];

  const switchMode = (mode: DocMode) => {
    setDocMode(mode);
    const first = ENDPOINTS.find((e) => e.mode === mode);
    if (first) setDocAction(first.id);
  };
  const baseUrl = "https://gateway.yourdomain.com";

  const isH2H = activeEp.id.startsWith("h2h_") || activeEp.id === "hosted_initiate";

  const snippet = (() => {
    if (docLang === "curl") {
      const authLines = isH2H
        ? `  -H "X-API-Key: sk_live_your_secret_key"`
        : `  -H "Authorization: Bearer sk_live_your_secret_key" \\\n  -H "X-Client-Key: pk_live_your_publishable_key"`;
      if (activeEp.method === "GET") {
        return `curl -X GET "${baseUrl}${activeEp.path}" \\\n${authLines}`;
      }
      return `curl -X POST "${baseUrl}${activeEp.path}" \\\n${authLines} \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(activeEp.body, null, 2)}'`;
    }
    if (docLang === "node") {
      const authObj = isH2H
        ? `    "X-API-Key": "sk_live_your_secret_key",`
        : `    "Authorization": "Bearer sk_live_your_secret_key",\n    "X-Client-Key": "pk_live_your_publishable_key",`;
      if (activeEp.method === "GET") {
        return `const res = await fetch("${baseUrl}${activeEp.path}", {
  method: "GET",
  headers: {
${authObj}
  },
});
const data = await res.json();`;
      }
      return `const res = await fetch("${baseUrl}${activeEp.path}", {
  method: "POST",
  headers: {
${authObj}
    "Content-Type": "application/json",
  },
  body: JSON.stringify(${JSON.stringify(activeEp.body, null, 2)}),
});
const data = await res.json();`;
    }
    const phpAuth = isH2H
      ? `    "X-API-Key: sk_live_your_secret_key",`
      : `    "Authorization: Bearer sk_live_your_secret_key",\n    "X-Client-Key: pk_live_your_publishable_key",`;
    if (activeEp.method === "GET") {
      return `$ch = curl_init("${baseUrl}${activeEp.path}");
curl_setopt_array($ch, [
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_HTTPHEADER => [
${phpAuth}
  ],
]);
$response = json_decode(curl_exec($ch), true);`;
    }
    return `$ch = curl_init("${baseUrl}${activeEp.path}");
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_HTTPHEADER => [
${phpAuth}
    "Content-Type: application/json",
  ],
  CURLOPT_POSTFIELDS => json_encode(${JSON.stringify(activeEp.body, null, 2)}),
]);
$response = json_decode(curl_exec($ch), true);`;
  })();

  const copy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  return (
    <div className="min-h-screen bg-canvas text-slate-900">
      {/* Public Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo className="h-8 w-8 rounded-[9px]" />
            <div className="leading-none">
              <span className="block text-[15px] font-semibold tracking-[-0.02em] text-slate-900">
                New Gateway
              </span>
              <span className="mt-0.5 block text-[11px] font-medium text-slate-400">
                Developer Docs
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-[13.5px] font-medium text-slate-600 md:flex">
            <Link href="/" className="transition-colors hover:text-slate-900">
              Home
            </Link>
            <a href="#authentication" className="transition-colors hover:text-slate-900">
              Authentication
            </a>
            <a href="#endpoints" className="transition-colors hover:text-slate-900">
              API Reference
            </a>
            <a href="#webhooks" className="transition-colors hover:text-slate-900">
              Webhooks
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link href={hydrated && token ? "/developers" : "/login"}>
              <Button variant="primary" size="sm" icon={<Icon.Key width={14} height={14} />}>
                {hydrated && token ? "Developer Console" : "Get API Keys"}
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="border-b border-line bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 sm:py-12">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <Badge className="mb-3 bg-brand-50 text-brand-700 ring-brand-600/15" dot="bg-brand-600">
                REST API v1 · JSON
              </Badge>
              <h1 className="text-[26px] font-bold tracking-[-0.03em] text-slate-900 sm:text-[34px]">
                New Gateway Developer Documentation
              </h1>
              <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-slate-600">
                Everything you need to create MFS payments, check real-time merchant balances,
                process payouts, and verify webhook callbacks.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/">
                <Button variant="secondary" size="sm">
                  Back to Home
                </Button>
              </Link>
              <Link href={hydrated && token ? "/developers" : "/login"}>
                <Button variant="primary" size="sm">
                  {hydrated && token ? "Open Live Tester" : "Sign in to Test"}
                  <Icon.ChevronRight width={14} height={14} />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Sticky Guide Nav */}
          <aside className="lg:col-span-3">
            <div className="sticky top-22 space-y-4">
              <Card className="p-3">
                <p className="mb-2 px-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                  Documentation
                </p>
                <nav className="flex flex-wrap gap-1 lg:flex-col">
                  {[
                    { href: "#authentication", label: "1. Authentication" },
                    { href: "#endpoints", label: "2. API Endpoints" },
                    { href: "#webhooks", label: "3. Webhooks" },
                    { href: "#errors", label: "4. Status & Errors" },
                  ].map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      className="rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                    >
                      {item.label}
                    </a>
                  ))}
                </nav>
              </Card>

              <Card className="p-4">
                <p className="text-[12.5px] font-semibold text-slate-900">Base URL</p>
                <p className="mt-1 break-all rounded-lg bg-sunken px-2.5 py-1.5 font-mono text-[11.5px] text-slate-700">
                  {baseUrl}
                </p>
              </Card>
            </div>
          </aside>

          {/* Right Documentation Sections */}
          <div className="space-y-8 lg:col-span-9">
            {/* Integration Modes Overview */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => switchMode("direct")}
                className="text-left cursor-pointer"
              >
                <Card
                  className={cn(
                    "h-full p-5 transition-all",
                    docMode === "direct"
                      ? "border-brand-300 ring-2 ring-brand-500/15"
                      : "hover:border-slate-300"
                  )}
                >
                  <Badge className="mb-2 bg-brand-50 text-brand-700 ring-brand-600/15">
                    Mode 1 · Direct Payment (Hosted Page)
                  </Badge>
                  <h3 className="text-[15.5px] font-semibold text-slate-900">
                    Universal Merchant Payment Page
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
                    Create a session via <code className="font-mono text-slate-800">POST /api/h2h/payments/initiate</code>{" "}
                    and redirect or embed <code className="font-mono text-slate-800">/pay/&#123;token&#125;</code> inside your merchant panel.
                  </p>
                </Card>
              </button>
              <button
                type="button"
                onClick={() => switchMode("h2h")}
                className="text-left cursor-pointer"
              >
                <Card
                  className={cn(
                    "h-full p-5 transition-all",
                    docMode === "h2h"
                      ? "border-emerald-300 ring-2 ring-emerald-500/15"
                      : "hover:border-slate-300"
                  )}
                >
                  <Badge className="mb-2 bg-emerald-50 text-emerald-700 ring-emerald-600/15">
                    Mode 2 · H2H API (Custom UI)
                  </Badge>
                  <h3 className="text-[15.5px] font-semibold text-slate-900">
                    Host-to-Host Direct JSON API
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
                    Fetch online methods &amp; numbers via <code className="font-mono text-slate-800">GET /api/h2h/methods</code>,
                    create payment, show <code className="font-mono text-slate-800">mfs_number</code> in your UI, and submit TrxID.
                  </p>
                </Card>
              </button>
            </section>

            {/* 1. Authentication */}
            <section id="authentication" className="scroll-mt-22">
              <Card className="p-5 sm:p-6">
                <h2 className="text-[18px] font-semibold text-slate-900">
                  1. Authentication
                </h2>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">
                  Every API request must include your merchant <strong className="text-slate-800">Secret Key</strong> in
                  the <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">Authorization</code> header
                  and your <strong className="text-slate-800">Publishable Key</strong> in{" "}
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">X-Client-Key</code>.
                </p>
                <div className="h-scroll mt-4 overflow-x-auto rounded-xl bg-slate-900 p-4 text-[12px] leading-relaxed text-slate-100">
                  <pre className="font-mono whitespace-pre">{`Authorization: Bearer sk_live_your_secret_key
X-Client-Key: pk_live_your_publishable_key
Content-Type: application/json`}</pre>
                </div>
              </Card>
            </section>

            {/* 2. API Endpoints */}
            <section id="endpoints" className="scroll-mt-22 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-[18px] font-semibold text-slate-900">
                    2. API Endpoints
                  </h2>
                  <p className="mt-1 text-[13.5px] text-slate-500">
                    Switch between Direct Payment and H2H tabs to inspect parameters and examples.
                  </p>
                </div>

                {/* Top-Level Mode Tabs */}
                <div className="inline-flex rounded-xl border border-line bg-sunken/70 p-1">
                  <button
                    type="button"
                    onClick={() => switchMode("direct")}
                    className={cn(
                      "cursor-pointer rounded-lg px-3.5 py-1.5 text-[12.5px] font-semibold transition-all",
                      docMode === "direct"
                        ? "bg-white text-brand-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    Direct Payment
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode("h2h")}
                    className={cn(
                      "cursor-pointer rounded-lg px-3.5 py-1.5 text-[12.5px] font-semibold transition-all",
                      docMode === "h2h"
                        ? "bg-white text-emerald-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    H2H API
                  </button>
                </div>
              </div>

              {/* Endpoint Picker Tabs */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {visibleEndpoints.map((ep) => {
                  const active = docAction === ep.id;
                  return (
                    <button
                      key={ep.id}
                      type="button"
                      onClick={() => setDocAction(ep.id)}
                      className={cn(
                        "flex cursor-pointer flex-col gap-1 rounded-xl border p-3.5 text-left transition-all",
                        active
                          ? "border-brand-300 bg-brand-50/70 shadow-card"
                          : "border-line bg-white hover:border-slate-300"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 font-mono text-[10.5px] font-semibold",
                            ep.method === "GET"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-brand-100 text-brand-800"
                          )}
                        >
                          {ep.method}
                        </span>
                        <span className="text-[13px] font-semibold text-slate-900">
                          {ep.title}
                        </span>
                      </div>
                      <span className="truncate font-mono text-[11px] text-slate-500">
                        {ep.path}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active Endpoint Details */}
              <Card className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft px-5 py-3.5">
                  <div className="min-w-0">
                    <h3 className="text-[14.5px] font-semibold text-slate-900">
                      {activeEp.title}
                    </h3>
                    <p className="mt-0.5 text-[12.5px] text-slate-500">{activeEp.summary}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 rounded-lg bg-sunken p-1">
                      {(["curl", "node", "php"] as const).map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setDocLang(lang)}
                          className={cn(
                            "cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase transition-all",
                            docLang === lang
                              ? "bg-white text-slate-900 shadow-card"
                              : "text-slate-500 hover:text-slate-800"
                          )}
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Icon.Copy width={13} height={13} />}
                      onClick={() => copy("snippet", snippet)}
                    >
                      {copiedId === "snippet" ? "Copied" : "Copy"}
                    </Button>
                  </div>
                </div>

                <div className="space-y-5 p-5">
                  <div className="h-scroll overflow-x-auto rounded-xl bg-slate-900 p-4 text-[12px] leading-relaxed text-slate-100">
                    <pre className="font-mono whitespace-pre">{snippet}</pre>
                  </div>

                  {activeEp.params.length > 0 && (
                    <div>
                      <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-wide text-slate-400">
                        Request body parameters
                      </p>
                      <div className="h-scroll overflow-x-auto rounded-xl border border-line">
                        <table className="w-full min-w-[520px] border-collapse text-left text-[12.5px]">
                          <thead>
                            <tr className="border-b border-line-soft bg-sunken/50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                              <th className="px-3.5 py-2">Field</th>
                              <th className="px-3 py-2">Type</th>
                              <th className="px-3 py-2">Required</th>
                              <th className="px-3.5 py-2">Description</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line-soft">
                            {activeEp.params.map((p) => (
                              <tr key={p.name}>
                                <td className="px-3.5 py-2 font-mono font-semibold text-slate-900">
                                  {p.name}
                                </td>
                                <td className="px-3 py-2 font-mono text-slate-500">{p.type}</td>
                                <td className="px-3 py-2">
                                  {p.required ? (
                                    <Badge className="bg-amber-50 text-amber-700 ring-amber-600/15">
                                      Required
                                    </Badge>
                                  ) : (
                                    <span className="text-[11.5px] text-slate-400">Optional</span>
                                  )}
                                </td>
                                <td className="px-3.5 py-2 text-slate-600">{p.desc}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-[11.5px] font-semibold uppercase tracking-wide text-slate-400">
                        Sample JSON response (200 OK)
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          copy("resp", JSON.stringify(activeEp.response, null, 2))
                        }
                        className="cursor-pointer text-[11.5px] font-medium text-brand-600 hover:underline"
                      >
                        {copiedId === "resp" ? "Copied" : "Copy JSON"}
                      </button>
                    </div>
                    <div className="h-scroll overflow-x-auto rounded-xl bg-slate-900 p-4 text-[12px] leading-relaxed text-emerald-300">
                      <pre className="font-mono whitespace-pre">
                        {JSON.stringify(activeEp.response, null, 2)}
                      </pre>
                    </div>
                  </div>
                </div>
              </Card>
            </section>

            {/* 3. Webhooks */}
            <section id="webhooks" className="scroll-mt-22">
              <Card className="p-5 sm:p-6">
                <h2 className="text-[18px] font-semibold text-slate-900">
                  3. Webhooks &amp; Events
                </h2>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">
                  Configure webhook endpoints in your Merchant Developer Console to receive real-time
                  HTTP POST notifications for{" "}
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">deposit.completed</code>,{" "}
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">deposit.failed</code>,{" "}
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">withdrawal.completed</code>, and{" "}
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">reversal.created</code>.
                </p>
                <div className="h-scroll mt-4 overflow-x-auto rounded-xl bg-slate-900 p-4 text-[12px] leading-relaxed text-emerald-300">
                  <pre className="font-mono whitespace-pre">{WEBHOOK_SAMPLE}</pre>
                </div>
              </Card>
            </section>

            {/* 4. Error Codes */}
            <section id="errors" className="scroll-mt-22">
              <Card className="overflow-hidden">
                <div className="border-b border-line-soft px-5 py-4">
                  <h2 className="text-[18px] font-semibold text-slate-900">
                    4. HTTP Status &amp; Error Codes
                  </h2>
                </div>
                <div className="divide-y divide-line-soft">
                  {ERROR_CODES.map((e) => (
                    <div
                      key={e.code}
                      className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:gap-4"
                    >
                      <span className="w-24 shrink-0 font-mono text-[12.5px] font-semibold text-slate-900">
                        {e.code}
                      </span>
                      <span className="w-32 shrink-0 text-[12.5px] font-medium text-slate-700">
                        {e.label}
                      </span>
                      <span className="text-[13px] text-slate-500">{e.desc}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </section>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-line bg-white py-6">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 text-[12px] text-slate-500 sm:px-6">
          <span>© 2026 New Gateway · Developer Documentation</span>
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:text-slate-900">
              Home
            </Link>
            <Link href="/login" className="hover:text-slate-900">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
