import { Icon } from "@/components/ui/Icons";

/** All homepage copy lives here, so wording can change without touching layout. */

export const NAV = [
  { href: "#solutions", label: "Solutions" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#risk", label: "Risk controls" },
  { href: "#platform", label: "Platform" },
];

export const CHANNELS = [
  // The bKash file has blank space above and below the mark, so it is drawn larger.
  { name: "bKash", logo: "/mfs/bkash.png", size: "h-18 -my-4" },
  { name: "Nagad", logo: "/mfs/nagad.png", size: "h-10" },
  { name: "Rocket", logo: "/mfs/rocket.png", size: "h-10" },
];

export const SOLUTIONS = [
  {
    icon: Icon.Spark,
    title: "Gaming",
    desc: "Secure payments for gaming and esports platforms.",
    points: [
      "Player top-ups from mobile wallets",
      "Prize and reward payouts",
      "Hosted checkout or your own in-app screen",
    ],
  },
  {
    icon: Icon.Trend,
    title: "Trading",
    desc: "Fast and secure trading payment solutions.",
    points: [
      "Account funding matched by TrxID and amount",
      "Withdrawals through a single API call",
      "Ledger history for reconciling transfers",
    ],
  },
  {
    icon: Icon.Chart,
    title: "Forex",
    desc: "Reliable payment processing for licensed forex brokers.",
    points: [
      "Client deposits and withdrawals in BDT",
      "Your own reference ID on each transaction",
      "Signed webhooks to update client balances",
    ],
  },
  {
    icon: Icon.Store,
    title: "Sports",
    desc: "Sports betting payment solutions for licensed operators.",
    points: [
      "Wallet deposits verified automatically",
      "Winnings paid to mobile wallets",
      "Payout status by API and webhook",
    ],
  },
];

export const FLOWS = [
  {
    icon: Icon.Download,
    title: "Deposit",
    desc: "Collect money from your customers' wallets.",
    steps: [
      { title: "Create a payment", desc: "Send the amount and your order reference." },
      { title: "Customer pays", desc: "They choose bKash, Nagad, or Rocket at checkout." },
      { title: "Get confirmation", desc: "We match the TrxID and amount, then notify your server." },
    ],
  },
  {
    icon: Icon.External,
    title: "Payout",
    desc: "Send money from your balance to a wallet.",
    steps: [
      { title: "Request a payout", desc: "Send the wallet number, channel, and amount." },
      { title: "Transfer is sent", desc: "An available channel sends the money." },
      { title: "Get the result", desc: "We check the wallet history and update the status." },
    ],
  },
];

export const RISK_CONTROLS = [
  {
    icon: Icon.Check,
    title: "Payment verification",
    desc: "Deposits are matched by TrxID and amount before they complete.",
  },
  {
    icon: Icon.Copy,
    title: "Duplicate TrxID checks",
    desc: "A TrxID already in use cannot be claimed by a second payment.",
  },
  {
    icon: Icon.User,
    title: "KYC review",
    desc: "Review account documents and verification status in the console.",
  },
  {
    icon: Icon.Lock,
    title: "IP controls and rate limits",
    desc: "Whitelist API servers, block addresses, and cap request volume.",
  },
  {
    icon: Icon.Key,
    title: "Signed webhooks",
    desc: "HMAC signatures let your server confirm who sent each event.",
  },
  {
    icon: Icon.Receipt,
    title: "Full ledger trail",
    desc: "Each deposit, payout, and fee is recorded with a running balance.",
  },
];

export const PLATFORM = [
  {
    icon: Icon.Card,
    title: "Wallet routing",
    desc: "Use Personal, Merchant, and Agent accounts across all three channels.",
  },
  {
    icon: Icon.Percent,
    title: "Fees and commissions",
    desc: "Set rates by channel and role, with each charge shown in the ledger.",
  },
  {
    icon: Icon.Hierarchy,
    title: "Partner and agent network",
    desc: "Manage agent levels, float transfers, and credit limits.",
  },
  {
    icon: Icon.Code,
    title: "Sandbox and REST API",
    desc: "Test deposits and payouts with sandbox keys before going live.",
  },
];
