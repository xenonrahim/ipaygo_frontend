"use client";

import { useState } from "react";
import Link from "next/link";
import { useAppSelector } from "@/store/hooks";
import { useGetPublicEnvironmentQuery } from "@/store/apiSlice";
import { useBrand } from "@/lib/useBrand";
import { Icon, Logo } from "@/components/ui/Icons";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

type DocMode = "account" | "gateway" | "h2h" | "payouts" | "transactions";
type DocAction =
  | "h2h_balance"
  | "h2h_rate_limits"
  | "hosted_initiate"
  | "gateway_direct"
  | "gateway_track"
  | "h2h_methods"
  | "h2h_initiate"
  | "h2h_submit"
  | "h2h_status"
  | "h2h_withdraw"
  | "h2h_withdraw_track"
  | "h2h_txn_list"
  | "h2h_txn_status";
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
    id: "h2h_balance",
    mode: "account",
    method: "GET",
    path: "/api/h2h/balance",
    title: "Get Merchant Balance & Profile",
    summary:
      "Retrieve the authenticated merchant's live balance, credit limit, available balance, and active mode (live or sandbox).",
    params: [],
    response: {
      ok: true,
      mode: "live",
      merchant: {
        id: 12,
        public_id: "32055454",
        name: "Acme Merchant",
        email: "merchant@example.com",
        balance: 48500,
        credit_limit: 10000,
        available: 58500,
        is_active: true,
      },
    },
  },
  {
    id: "h2h_rate_limits",
    mode: "account",
    method: "GET",
    path: "/api/h2h/rate-limits",
    title: "Get API & Browser Rate Limits",
    summary:
      "Check configured H2H API and browser checkout rate limit thresholds for your account.",
    params: [],
    response: {
      ok: true,
      api_enabled: true,
      h2h_limit: 1200,
      api_window_sec: 60,
    },
  },
  {
    id: "hosted_initiate",
    mode: "gateway",
    method: "POST",
    path: "/api/h2h/gateway/create",
    title: "Option 1 · Create (All Methods)",
    summary:
      "Customer sees all available online methods (bKash, Nagad, Rocket) & types on the Gateway page and picks one; a number is assigned via round-robin on click. On completed/pending/cancelled, redirects to success_url or redirect_url with ?token=...&reference=...&status=...&trx_id=....",
    params: [
      { name: "amount", type: "number", required: true, desc: "Whole number amount in BDT (must be >= 1)." },
      { name: "reference", type: "string", required: false, desc: "Unique merchant order reference." },
      { name: "note", type: "string", required: false, desc: "Order note or customer description." },
      { name: "redirect_url", type: "string", required: false, desc: "Optional override (defaults to your saved merchant Redirect URL)." },
      { name: "success_url", type: "string", required: false, desc: "Optional override (defaults to your saved merchant Success URL)." },
      { name: "timeout_seconds", type: "number", required: false, desc: "Checkout timer in seconds (30–3600, default 600)." },
    ],
    body: {
      amount: 1100,
      reference: "ORDER-1001",
      note: "Order #1001",
    },
    response: {
      ok: true,
      payment_url: "http://localhost:3000/pay/pay_9f8a7b6c5d4e",
      payment: {
        token: "pay_9f8a7b6c5d4e",
        reference: "ORDER-1001",
        amount: 1100,
        status: "initiated",
        test_mode: false,
      },
    },
  },
  {
    id: "gateway_direct",
    mode: "gateway",
    method: "POST",
    path: "/api/h2h/gateway/create",
    title: "Option 2 · Create (Direct Method)",
    summary:
      "Pre-select method & mfs_type; a receiving number is assigned immediately via round-robin and payment_url opens directly on the Pay screen (supports Back to switch method, Cancel payment, and automatic redirect with status query params).",
    params: [
      { name: "amount", type: "number", required: true, desc: "Whole number amount in BDT (must be >= 1)." },
      { name: "method", type: "string", required: true, desc: "MFS channel: bkash, nagad, or rocket." },
      { name: "mfs_type", type: "string", required: false, desc: "Channel type: personal, merchant, or agent (default: agent)." },
      { name: "reference", type: "string", required: false, desc: "Unique merchant order reference." },
      { name: "note", type: "string", required: false, desc: "Order note or customer description." },
    ],
    body: {
      amount: 1100,
      method: "bkash",
      mfs_type: "agent",
      reference: "ORDER-1002",
      note: "Order #1002",
    },
    response: {
      ok: true,
      payment_url: "http://localhost:3000/pay/pay_9f8a7b6c5d4e",
      payment: {
        token: "pay_9f8a7b6c5d4e",
        reference: "ORDER-1002",
        amount: 1100,
        method: "bkash",
        mfs_type: "agent",
        mfs_number: "017XXXXXXXX",
        status: "initiated",
        test_mode: false,
      },
    },
  },
  {
    id: "gateway_track",
    mode: "gateway",
    method: "GET",
    path: "/api/h2h/payments/{token}",
    title: "Payment Gateway: Track Status",
    summary:
      "Track Payment Gateway status and details using payment token, order reference, or trx_id.",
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
        from_number: "01711111111",
        status: "completed",
        trx_id: "TRX987654321",
        test_mode: false,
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
      { name: "from_number", type: "string", required: false, desc: "Customer sender MFS mobile number." },
      { name: "trx_id", type: "string", required: false, desc: "Optional MFS transaction ID (also accepts transaction_id) to verify immediately." },
      { name: "reference", type: "string", required: false, desc: "Unique merchant order reference." },
      { name: "note", type: "string", required: false, desc: "Order note or customer description." },
    ],
    body: {
      amount: 1100,
      method: "bkash",
      mfs_type: "agent",
      from_number: "01711111111",
      trx_id: "TRX987654321",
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
        from_number: "01711111111",
        status: "verifying",
        trx_id: "TRX987654321",
        test_mode: false,
      },
    },
  },
  {
    id: "h2h_submit",
    mode: "h2h",
    method: "POST",
    path: "/api/h2h/payments/update",
    title: "H2H: Update payment",
    summary:
      "Update trx_id, amount, and/or from_number under the session token while the payment is not yet completed (re-triggers verification; /api/h2h/payments/submit is also supported).",
    params: [
      { name: "token", type: "string", required: false, desc: "Payment token from initiate (required if reference is omitted)." },
      { name: "reference", type: "string", required: false, desc: "Payment reference (alternative to token)." },
      { name: "trx_id", type: "string", required: false, desc: "Customer's MFS Transaction ID (required if not already set on session)." },
      { name: "amount", type: "number", required: false, desc: "Optional updated whole-number amount in BDT while status is not completed." },
      { name: "from_number", type: "string", required: false, desc: "Optional updated customer sender MFS number." },
    ],
    body: {
      token: "pay_9f8a7b6c5d4e",
      trx_id: "TRX987654321",
      amount: 1100,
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
      "Host-to-Host: Trace live payment status and details by payment token, reference, or trx_id.",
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
    mode: "payouts",
    method: "POST",
    path: "/api/h2h/withdrawals",
    title: "Withdraw: Request Payout",
    summary:
      "Request an MFS payout (Personal = Send Money, Agent = Cash In). In live mode, runs auto-payout & verification; in sandbox mode, simulates a completed payout from your Sandbox Wallet.",
    params: [
      { name: "amount", type: "number", required: true, desc: "Whole number payout amount in BDT." },
      { name: "method", type: "string", required: true, desc: "MFS channel: bkash, nagad, or rocket." },
      { name: "mfs_type", type: "string", required: false, desc: "Receiver type: personal (default) or agent." },
      { name: "mfs_number", type: "string", required: true, desc: "Receiver mobile money number." },
      { name: "reference", type: "string", required: false, desc: "Your unique payout reference ID (server also generates a token)." },
      { name: "note", type: "string", required: false, desc: "Internal payout note." },
    ],
    body: {
      amount: 2500,
      method: "bkash",
      mfs_type: "personal",
      mfs_number: "01711111111",
      reference: "PAYOUT-509",
      note: "Payout #509",
    },
    response: {
      ok: true,
      balance: 46000,
      transaction: {
        id: 1043,
        token: "pay_7c8d9e0f1a2b",
        reference: "PAYOUT-509",
        kind: "withdrawal",
        status: "processing",
        amount: 2500,
        method: "bkash",
        mfs_type: "personal",
        mfs_number: "01711111111",
        created_at: "2026-12-13T15:30:00Z",
      },
    },
  },
  {
    id: "h2h_withdraw_track",
    mode: "payouts",
    method: "GET",
    path: "/api/h2h/transactions/{reference}",
    title: "Withdraw: Track Status",
    summary:
      "Track live payout / withdrawal status by reference (e.g. WDL-... or WDL-SANDBOX-... in sandbox).",
    params: [],
    response: {
      ok: true,
      transaction: {
        id: 1043,
        token: "pay_7c8d9e0f1a2b",
        reference: "PAYOUT-509",
        kind: "withdrawal",
        status: "completed",
        amount: 2500,
        method: "bkash",
        mfs_type: "personal",
        mfs_number: "01711111111",
        review_note: "Auto-verified payout · TrxID: CJK9823410",
        settled_at: "2026-12-13T15:30:06Z",
      },
    },
  },
  {
    id: "h2h_txn_list",
    mode: "transactions",
    method: "GET",
    path: "/api/h2h/transactions?limit=50",
    title: "List Merchant Transactions",
    summary:
      "List recent merchant transactions (in sandbox mode, returns isolated sandbox deposits and withdrawals).",
    params: [],
    response: {
      ok: true,
      mode: "live",
      transactions: [
        {
          id: 1043,
          reference: "WDL-261213-000105",
          kind: "withdrawal",
          status: "completed",
          amount: 2500,
          method: "bkash",
          mfs_type: "personal",
          mfs_number: "01711111111",
          created_at: "2026-12-13T15:30:00Z",
        },
      ],
    },
  },
  {
    id: "h2h_txn_status",
    mode: "transactions",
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
        token: "pay_7c8d9e0f1a2b",
        reference: "PAYOUT-509",
        kind: "withdrawal",
        status: "completed",
        amount: 2500,
        method: "bkash",
        mfs_type: "personal",
        mfs_number: "01711111111",
        review_note: "Auto-verified payout · TrxID: CJK9823410",
        settled_at: "2026-12-13T15:30:06Z",
      },
    },
  },
];

const WEBHOOK_SAMPLE = `{
  "id": "evt_9a8b7c6d5e4f3a2b",
  "event": "deposit.completed",
  "mode": "sandbox",
  "test": true,
  "authorized_key": "auth_test_0012...",
  "delivered_at": "2026-12-14T03:00:00Z",
  "data": {
    "token": "pay_9f8a7b6c5d4e",
    "reference": "GW-SANDBOX-1001",
    "amount": 1100,
    "method": "bkash",
    "mfs_type": "agent",
    "mfs_number": "01700000001",
    "trx_id": "TRXSUCCESS",
    "status": "completed",
    "test_mode": true
  }
}`;

const PAYMENT_STATUSES = [
  { status: "initiated", tone: "bg-slate-100 text-slate-700", desc: "Session created; awaiting method selection or TrxID submission." },
  { status: "verifying", tone: "bg-sky-50 text-sky-700", desc: "TrxID submitted; verification is running against upstream MFS history." },
  { status: "completed", tone: "bg-emerald-50 text-emerald-700", desc: "Verified and settled (credits live balance or Sandbox Wallet)." },
  { status: "pending", tone: "bg-amber-50 text-amber-700", desc: "Timed out, customer left while verifying, or awaiting manual confirmation." },
  { status: "failed", tone: "bg-rose-50 text-rose-700", desc: "Rejected or TrxID mismatch (e.g. TRXFAIL in sandbox); customer may retry." },
  { status: "cancelled", tone: "bg-slate-100 text-slate-600", desc: "Customer cancelled before submitting a TrxID (no funds moved)." },
];

const WITHDRAWAL_STATUSES = [
  { status: "pending", tone: "bg-amber-50 text-amber-700", desc: "Queued and awaiting admin review or SIM availability." },
  { status: "processing", tone: "bg-sky-50 text-sky-700", desc: "Auto-payout and upstream verification in progress." },
  { status: "completed", tone: "bg-emerald-50 text-emerald-700", desc: "Payout delivered and settled." },
  { status: "failed", tone: "bg-rose-50 text-rose-700", desc: "Rejected or failed (balance refunded)." },
  { status: "cancelled", tone: "bg-slate-100 text-slate-600", desc: "Cancelled before payout execution." },
  { status: "reversed", tone: "bg-slate-100 text-slate-700", desc: "Settled transaction reversed by admin." },
];

const ERROR_CODES = [
  { code: "200 / 201", label: "OK", desc: "Request succeeded and resource was returned or created." },
  { code: "400", label: "Bad Request", desc: "Missing required fields or invalid amount/channel format." },
  { code: "401", label: "Unauthorized", desc: "Invalid, missing, or mode-mismatched X-Public-Key / X-API-Key headers." },
  { code: "403", label: "Forbidden", desc: "Account inactive, KYC unverified, or insufficient permissions." },
  { code: "422", label: "Unprocessable", desc: "No online MFS SIM is ready for the requested channel, or insufficient available balance for withdrawal." },
];

export default function PublicDevelopersPage() {
  const { token, hydrated } = useAppSelector((s) => s.auth);
  const { brand, isLoading: brandLoading } = useBrand();
  const { data: envData } = useGetPublicEnvironmentQuery();
  const optMode = envData?.environment?.gatewayOptionMode;
  const allowOption1 = optMode ? optMode !== "option2" : envData?.environment?.gatewayAllMethods !== false;
  const allowOption2 = optMode ? optMode !== "option1" : envData?.environment?.gatewayDirectMethod !== false;
  const allowH2H = envData?.environment?.h2hEnabled !== false;
  const [docMode, setDocMode] = useState<DocMode>("gateway");
  const [docEnv, setDocEnv] = useState<"live" | "sandbox">("live");
  const [docAction, setDocAction] = useState<DocAction>("hosted_initiate");
  const [docLang, setDocLang] = useState<DocLang>("curl");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const effectiveMode: DocMode = !allowH2H && docMode === "h2h" ? "gateway" : docMode;
  const isEndpointVisible = (e: EndpointDef) => {
    if (!allowOption1 && e.id === "hosted_initiate") return false;
    if (!allowOption2 && e.id === "gateway_direct") return false;
    if (!allowH2H && e.mode === "h2h") return false;
    return true;
  };
  const visibleEndpoints = ENDPOINTS.filter((e) => e.mode === effectiveMode && isEndpointVisible(e));
  const activeEp = visibleEndpoints.find((e) => e.id === docAction) ?? visibleEndpoints[0];

  const switchMode = (mode: DocMode, scrollToEndpoints = false) => {
    setDocMode(mode);
    const first = ENDPOINTS.find((e) => e.mode === mode && isEndpointVisible(e));
    if (first) setDocAction(first.id);
    if (scrollToEndpoints && typeof document !== "undefined") {
      document.getElementById("endpoints")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };
  const baseUrl =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "https://gateway.yourdomain.com";

  const isH2H = true;
  const pubKeyExample =
    docEnv === "sandbox" ? "pk_test_your_publishable_key" : "pk_live_your_publishable_key";
  const secKeyExample =
    docEnv === "sandbox" ? "sk_test_your_secret_key" : "sk_live_your_secret_key";

  const sampleResponse = (() => {
    if (docEnv !== "sandbox") return activeEp.response;
    const raw = activeEp.response as Record<string, unknown>;
    if (raw && typeof raw.payment === "object" && raw.payment !== null) {
      return {
        ...raw,
        payment: { ...(raw.payment as Record<string, unknown>), test_mode: true },
      };
    }
    if (activeEp.id === "h2h_withdraw" && raw && typeof raw.transaction === "object" && raw.transaction !== null) {
      return {
        ...raw,
        test_mode: true,
        transaction: {
          ...(raw.transaction as Record<string, unknown>),
          reference: "WDL-SANDBOX-9F8A7B6C",
          status: "completed",
          charge_amount: 0,
          review_note: "Sandbox payout — simulated, no real funds moved",
        },
      };
    }
    return activeEp.response;
  })();

  const snippet = (() => {
    if (docLang === "curl") {
      const authLines = isH2H
        ? `  -H "X-Public-Key: ${pubKeyExample}" \\\n  -H "X-API-Key: ${secKeyExample}"`
        : `  -H "Authorization: Bearer ${secKeyExample}" \\\n  -H "X-Client-Key: ${pubKeyExample}"`;
      if (activeEp.method === "GET") {
        return `curl -X GET "${baseUrl}${activeEp.path}" \\\n${authLines}`;
      }
      return `curl -X POST "${baseUrl}${activeEp.path}" \\\n${authLines} \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(activeEp.body, null, 2)}'`;
    }
    if (docLang === "node") {
      const authObj = isH2H
        ? `    "X-Public-Key": "${pubKeyExample}",\n    "X-API-Key": "${secKeyExample}",`
        : `    "Authorization": "Bearer ${secKeyExample}",\n    "X-Client-Key": "${pubKeyExample}",`;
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
      ? `    "X-Public-Key: ${pubKeyExample}",\n    "X-API-Key: ${secKeyExample}",`
      : `    "Authorization: Bearer ${secKeyExample}",\n    "X-Client-Key: ${pubKeyExample}",`;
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
                {brand?.brand_name || "New Gateway"} Developer Documentation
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
                    { href: "#endpoints", label: "· Account & Keys", mode: "account" as const },
                    { href: "#endpoints", label: "· Payment Gateway", mode: "gateway" as const },
                    ...(allowH2H
                      ? [{ href: "#endpoints", label: "· H2H Payments", mode: "h2h" as const }]
                      : []),
                    { href: "#endpoints", label: "· Withdraw & Payouts", mode: "payouts" as const },
                    { href: "#endpoints", label: "· Transactions", mode: "transactions" as const },
                    { href: "#webhooks", label: "3. Webhooks" },
                    { href: "#errors", label: "4. Status & Errors" },
                  ].map((item) => {
                    const activeSub = "mode" in item && item.mode && effectiveMode === item.mode;
                    return (
                      <a
                        key={item.label}
                        href={item.href}
                        onClick={() => {
                          if ("mode" in item && item.mode) {
                            switchMode(item.mode);
                          }
                        }}
                        className={cn(
                          "rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                          activeSub
                            ? "bg-brand-50 font-semibold text-brand-700"
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        )}
                      >
                        {item.label}
                      </a>
                    );
                  })}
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
            {/* Integration Modes Overview: Pay-In (2 options) vs Pay-Out (Withdrawals) */}
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="rounded-2xl border border-line bg-sunken/30 p-3.5 lg:col-span-8">
                <p className="mb-2.5 px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                  {allowH2H ? "Accept Payments (Pay-In) · Choose 1 of 2 Ways" : "Accept Payments (Pay-In)"}
                </p>
                <div className={cn("grid grid-cols-1 gap-3", allowH2H && "sm:grid-cols-2")}>
                  <button
                    type="button"
                    onClick={() => switchMode("gateway", true)}
                    className="text-left cursor-pointer"
                  >
                    <Card
                      className={cn(
                        "h-full p-4 transition-all",
                        effectiveMode === "gateway"
                          ? "border-brand-300 ring-2 ring-brand-500/15"
                          : "hover:border-slate-300"
                      )}
                    >
                      <Badge className="mb-2 bg-brand-50 text-brand-700 ring-brand-600/15">
                        {allowH2H ? "Option 1 · Payment Gateway" : "Payment Gateway"}
                      </Badge>
                      <h3 className="text-[14.5px] font-semibold text-slate-900">
                        Universal Payment Gateway Page
                      </h3>
                      <p className="mt-1 text-[12px] leading-relaxed text-slate-600">
                        Create a link via <code className="font-mono text-slate-800">POST /api/h2h/gateway/create</code>{" "}
                        and redirect to <code className="font-mono text-slate-800">payment_url</code>.
                      </p>
                    </Card>
                  </button>
                  {allowH2H && (
                    <button
                      type="button"
                      onClick={() => switchMode("h2h", true)}
                      className="text-left cursor-pointer"
                    >
                      <Card
                        className={cn(
                          "h-full p-4 transition-all",
                          effectiveMode === "h2h"
                            ? "border-emerald-300 ring-2 ring-emerald-500/15"
                            : "hover:border-slate-300"
                        )}
                      >
                        <Badge className="mb-2 bg-emerald-50 text-emerald-700 ring-emerald-600/15">
                          Option 2 · H2H API (Custom UI)
                        </Badge>
                        <h3 className="text-[14.5px] font-semibold text-slate-900">
                          Host-to-Host Direct JSON API
                        </h3>
                        <p className="mt-1 text-[12px] leading-relaxed text-slate-600">
                          Fetch numbers via <code className="font-mono text-slate-800">GET /api/h2h/methods</code>,
                          initiate payment, and submit TrxID.
                        </p>
                      </Card>
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/30 p-3.5 lg:col-span-4">
                <p className="mb-2.5 px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-amber-700/80">
                  Send Money (Pay-Out)
                </p>
                <button
                  type="button"
                  onClick={() => switchMode("payouts", true)}
                  className="h-[calc(100%-26px)] w-full text-left cursor-pointer"
                >
                  <Card
                    className={cn(
                      "h-full p-4 transition-all",
                      docMode === "payouts"
                        ? "border-amber-300 ring-2 ring-amber-500/20"
                        : "hover:border-amber-300"
                    )}
                  >
                    <Badge className="mb-2 bg-amber-50 text-amber-800 ring-amber-600/15">
                      Withdraw &amp; Payouts
                    </Badge>
                    <h3 className="text-[14.5px] font-semibold text-slate-900">
                      MFS Payouts &amp; Withdrawals
                    </h3>
                    <p className="mt-1 text-[12px] leading-relaxed text-slate-600">
                      Send payouts via <code className="font-mono text-slate-800">POST /api/h2h/withdrawals</code>{" "}
                      and track status.
                    </p>
                  </Card>
                </button>
              </div>
            </section>

            {/* 1. Authentication */}
            <section id="authentication" className="scroll-mt-22">
              <Card className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-[18px] font-semibold text-slate-900">
                    1. Authentication
                  </h2>
                  <div className="inline-flex rounded-xl border border-line bg-sunken/70 p-1">
                    {(
                      [
                        { id: "live", label: "Live Mode" },
                        { id: "sandbox", label: "Sandbox Mode" },
                      ] as const
                    ).map((env) => (
                      <button
                        key={env.id}
                        type="button"
                        onClick={() => setDocEnv(env.id)}
                        className={cn(
                          "cursor-pointer rounded-lg px-3 py-1 text-[12px] font-semibold transition-all",
                          docEnv === env.id
                            ? env.id === "sandbox"
                              ? "bg-amber-50 text-amber-800 shadow-xs"
                              : "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        )}
                      >
                        {env.label}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600">
                  Every H2H API request must include <strong className="text-slate-800">both</strong> your{" "}
                  <strong className="text-slate-800">Publishable Key</strong> in{" "}
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">X-Public-Key</code> and
                  your <strong className="text-slate-800">Secret Key</strong> in{" "}
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">X-API-Key</code>. Both keys
                  must belong to the same mode (both <code className="font-mono text-[12px]">live</code> or both{" "}
                  <code className="font-mono text-[12px]">sandbox</code>).
                </p>
                {docEnv === "sandbox" && (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-[12.5px] leading-relaxed text-amber-900">
                    <strong>Sandbox Mode:</strong> Use <code className="font-mono font-semibold">pk_test_...</code> +{" "}
                    <code className="font-mono font-semibold">sk_test_...</code>. Use{" "}
                    <code className="font-mono font-semibold">TRXSUCCESS</code> to simulate a successful payment
                    (credits your <strong>Sandbox Wallet</strong>),{" "}
                    <code className="font-mono font-semibold">TRXFAIL</code> to simulate a rejected/failed payment, or
                    any other TrxID (e.g. <code className="font-mono font-semibold">TRXPENDING</code>) to simulate a{" "}
                    <strong>pending</strong> unconfirmed payment. Webhooks include{" "}
                    <code className="font-mono">&quot;mode&quot;: &quot;sandbox&quot;</code> and{" "}
                    <code className="font-mono">&quot;test&quot;: true</code>.
                  </div>
                )}
                <div className="h-scroll mt-4 overflow-x-auto rounded-xl bg-slate-900 p-4 text-[12px] leading-relaxed text-slate-100">
                  <pre className="font-mono whitespace-pre">{`X-Public-Key: ${pubKeyExample}
X-API-Key: ${secKeyExample}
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
                    Select a category tab to inspect endpoints, parameters, and live/sandbox examples.
                  </p>
                </div>

                {/* Top-Level Mode Tabs (mirrors Postman collection folders) */}
                <div className="inline-flex flex-wrap rounded-xl border border-line bg-sunken/70 p-1">
                  {(
                    [
                      { id: "account", label: "Account & Keys" },
                      { id: "gateway", label: "Payment Gateway" },
                      ...(allowH2H ? [{ id: "h2h" as const, label: "H2H Payments" }] : []),
                      { id: "payouts", label: "Withdraw & Payouts" },
                      { id: "transactions", label: "Transactions" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => switchMode(tab.id)}
                      className={cn(
                        "cursor-pointer rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-all",
                        effectiveMode === tab.id
                          ? "bg-white text-brand-700 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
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
                          copy("resp", JSON.stringify(sampleResponse, null, 2))
                        }
                        className="cursor-pointer text-[11.5px] font-medium text-brand-600 hover:underline"
                      >
                        {copiedId === "resp" ? "Copied" : "Copy JSON"}
                      </button>
                    </div>
                    <div className="h-scroll overflow-x-auto rounded-xl bg-slate-900 p-4 text-[12px] leading-relaxed text-emerald-300">
                      <pre className="font-mono whitespace-pre">
                        {JSON.stringify(sampleResponse, null, 2)}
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
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">payment.initiated</code>,{" "}
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">payment.verifying</code>,{" "}
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">payment.pending</code>,{" "}
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">payment.cancelled</code>,{" "}
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">deposit.completed</code>,{" "}
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">deposit.failed</code>,{" "}
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">withdrawal.completed</code>, and{" "}
                  <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-[12px]">reversal.created</code>.
                </p>
                <div className="h-scroll mt-4 overflow-x-auto rounded-xl bg-slate-900 p-4 text-[12px] leading-relaxed text-emerald-300">
                  <pre className="font-mono whitespace-pre">{WEBHOOK_SAMPLE}</pre>
                </div>
                <div className="mt-4 rounded-xl border border-line bg-sunken/40 p-4">
                  <p className="text-[12.5px] font-semibold text-slate-800">
                    Verify Webhook Signature (<code className="font-mono text-brand-700">X-Webhook-Signature</code>)
                  </p>
                  <p className="mt-1 text-[12px] text-slate-600">
                    Every webhook includes <code className="font-mono">X-Webhook-Signature: sha256=...</code> computed
                    over the raw JSON body using your endpoint&apos;s Webhook Secret. Always verify it with a
                    constant-time comparison:
                  </p>
                  <div className="h-scroll mt-3 overflow-x-auto rounded-xl bg-slate-900 p-3.5 text-[11.5px] leading-relaxed text-slate-100">
                    <pre className="font-mono whitespace-pre">{`// Node.js (Express / Next.js)
import crypto from "crypto";
const expected = "sha256=" + crypto.createHmac("sha256", WEBHOOK_SECRET).update(rawBody).digest("hex");
const valid = crypto.timingSafeEqual(Buffer.from(req.headers["x-webhook-signature"]), Buffer.from(expected));`}</pre>
                  </div>
                </div>
              </Card>
            </section>

            {/* 4. Statuses & Error Codes */}
            <section id="errors" className="scroll-mt-22 space-y-4">
              <Card className="overflow-hidden">
                <div className="border-b border-line-soft px-5 py-4">
                  <h2 className="text-[18px] font-semibold text-slate-900">
                    4. Payment &amp; Withdrawal Statuses
                  </h2>
                  <p className="mt-1 text-[13px] text-slate-500">
                    All possible <code className="font-mono text-slate-700">status</code> values returned by Payment Gateway, H2H, and Withdraw endpoints.
                  </p>
                </div>
                <div className="grid grid-cols-1 divide-y divide-line-soft lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                  <div>
                    <p className="border-b border-line-soft bg-sunken/40 px-5 py-2.5 text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
                      Payment / Gateway Session Statuses
                    </p>
                    <div className="divide-y divide-line-soft">
                      {PAYMENT_STATUSES.map((s) => (
                        <div key={s.status} className="flex items-start gap-3 px-5 py-3">
                          <span className={cn("mt-0.5 w-24 shrink-0 rounded-md px-2 py-0.5 text-center font-mono text-[11.5px] font-semibold", s.tone)}>
                            {s.status}
                          </span>
                          <span className="text-[12.5px] leading-relaxed text-slate-600">{s.desc}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="border-b border-line-soft bg-sunken/40 px-5 py-2.5 text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
                      Withdrawal / Transaction Statuses
                    </p>
                    <div className="divide-y divide-line-soft">
                      {WITHDRAWAL_STATUSES.map((s) => (
                        <div key={s.status} className="flex items-start gap-3 px-5 py-3">
                          <span className={cn("mt-0.5 w-24 shrink-0 rounded-md px-2 py-0.5 text-center font-mono text-[11.5px] font-semibold", s.tone)}>
                            {s.status}
                          </span>
                          <span className="text-[12.5px] leading-relaxed text-slate-600">{s.desc}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </Card>

              <Card className="overflow-hidden">
                <div className="border-b border-line-soft px-5 py-4">
                  <h3 className="text-[16px] font-semibold text-slate-900">
                    HTTP Status &amp; Error Codes
                  </h3>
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
          <span>© 2026 {brand?.brand_name || "New Gateway"} · Developer Documentation</span>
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
