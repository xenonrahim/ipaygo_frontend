// Illustrative sample data for design-preview pages only. These are obviously
// placeholder rows (shown under a "Design preview" banner), never presented as
// real gateway records.

export const SAMPLE_METHODS = ["bKash", "Nagad", "Rocket", "Upay", "Card"] as const;

export interface SamplePayment {
  id: string;
  customer: string;
  email: string;
  method: (typeof SAMPLE_METHODS)[number];
  amount: number;
  fee: number;
  status: "COMPLETED" | "PENDING" | "FAILED" | "REFUNDED" | "PROCESSING";
  date: string;
}

export const SAMPLE_PAYMENTS: SamplePayment[] = [
  { id: "UP-1A9F23", customer: "Rahim Uddin", email: "rahim@example.com", method: "bKash", amount: 2500, fee: 45, status: "COMPLETED", date: "2026-12-11T14:22:00" },
  { id: "UP-1A9F18", customer: "Karim Hossain", email: "karim@example.com", method: "Nagad", amount: 1200, fee: 22, status: "PENDING", date: "2026-12-11T13:05:00" },
  { id: "UP-1A9F02", customer: "Sadia Afrin", email: "sadia@example.com", method: "Card", amount: 8750, fee: 150, status: "COMPLETED", date: "2026-12-11T11:48:00" },
  { id: "UP-1A9EF7", customer: "Tanvir Ahmed", email: "tanvir@example.com", method: "Rocket", amount: 500, fee: 10, status: "FAILED", date: "2026-12-11T10:30:00" },
  { id: "UP-1A9EE1", customer: "Nusrat Jahan", email: "nusrat@example.com", method: "bKash", amount: 3200, fee: 58, status: "REFUNDED", date: "2026-12-10T19:14:00" },
  { id: "UP-1A9ED5", customer: "Mahmud Hasan", email: "mahmud@example.com", method: "Upay", amount: 1500, fee: 27, status: "COMPLETED", date: "2026-12-10T16:40:00" },
  { id: "UP-1A9EC9", customer: "Farhana Islam", email: "farhana@example.com", method: "Nagad", amount: 6400, fee: 115, status: "PROCESSING", date: "2026-12-10T15:02:00" },
  { id: "UP-1A9EB3", customer: "Imran Khan", email: "imran@example.com", method: "Card", amount: 12000, fee: 210, status: "COMPLETED", date: "2026-12-10T12:20:00" },
];

export interface SampleInvoice {
  id: string;
  to: string;
  amount: number;
  status: "PAID" | "PENDING" | "EXPIRED";
  due: string;
}

export const SAMPLE_INVOICES: SampleInvoice[] = [
  { id: "INV-2041", to: "Acme Merchant", amount: 15000, status: "PAID", due: "2026-12-08" },
  { id: "INV-2042", to: "Globex Ltd", amount: 8400, status: "PENDING", due: "2026-12-15" },
  { id: "INV-2043", to: "Soylent Corp", amount: 3200, status: "EXPIRED", due: "2026-12-01" },
  { id: "INV-2044", to: "Initech", amount: 22500, status: "PAID", due: "2026-12-09" },
  { id: "INV-2045", to: "Umbrella Co", amount: 4750, status: "PENDING", due: "2026-12-18" },
];

export interface SampleLink {
  id: string;
  title: string;
  amount: number | null;
  status: "ACTIVE" | "EXPIRED";
  clicks: number;
  conversions: number;
}

export const SAMPLE_LINKS: SampleLink[] = [
  { id: "pl_checkout_pro", title: "Pro plan checkout", amount: 2999, status: "ACTIVE", clicks: 1240, conversions: 86 },
  { id: "pl_donation", title: "Donation (open amount)", amount: null, status: "ACTIVE", clicks: 540, conversions: 41 },
  { id: "pl_event_tkt", title: "Event ticket", amount: 500, status: "ACTIVE", clicks: 2100, conversions: 312 },
  { id: "pl_oldsale", title: "Black Friday deal", amount: 1499, status: "EXPIRED", clicks: 5600, conversions: 890 },
];

export interface SampleGateway {
  id: string;
  name: string;
  tagline: string;
  enabled: boolean;
  mode: "Live" | "Sandbox";
}

export const SAMPLE_GATEWAYS: SampleGateway[] = [
  { id: "bkash", name: "bKash", tagline: "Mobile wallet", enabled: true, mode: "Live" },
  { id: "nagad", name: "Nagad", tagline: "Mobile wallet", enabled: true, mode: "Live" },
  { id: "rocket", name: "Rocket", tagline: "DBBL mobile banking", enabled: true, mode: "Sandbox" },
  { id: "upay", name: "Upay", tagline: "Mobile wallet", enabled: false, mode: "Sandbox" },
  { id: "card", name: "Card (SSLCommerz)", tagline: "Visa · Mastercard", enabled: true, mode: "Live" },
  { id: "stripe", name: "Stripe", tagline: "International cards", enabled: false, mode: "Sandbox" },
];

export interface SampleCustomer {
  id: string;
  name: string;
  email: string;
  orders: number;
  spent: number;
  joined: string;
}

export const SAMPLE_CUSTOMERS: SampleCustomer[] = [
  { id: "c1", name: "Rahim Uddin", email: "rahim@example.com", orders: 12, spent: 28500, joined: "2026-08-14" },
  { id: "c2", name: "Sadia Afrin", email: "sadia@example.com", orders: 7, spent: 41200, joined: "2026-09-02" },
  { id: "c3", name: "Tanvir Ahmed", email: "tanvir@example.com", orders: 3, spent: 5600, joined: "2026-10-21" },
  { id: "c4", name: "Nusrat Jahan", email: "nusrat@example.com", orders: 19, spent: 63400, joined: "2026-07-30" },
  { id: "c5", name: "Imran Khan", email: "imran@example.com", orders: 5, spent: 18900, joined: "2026-11-11" },
];

export interface SampleSms {
  id: string;
  sender: string;
  text: string;
  amount: number | null;
  trxId: string | null;
  matched: boolean;
  at: string;
}

export const SAMPLE_SMS: SampleSms[] = [
  { id: "s1", sender: "bKash", text: "You have received Tk 2,500.00 from 01712345678. TrxID 9AB1C2D3.", amount: 2500, trxId: "9AB1C2D3", matched: true, at: "2026-12-11T14:22:00" },
  { id: "s2", sender: "Nagad", text: "Cash In Tk 1,200.00 successful. TxnID N7X9Y2.", amount: 1200, trxId: "N7X9Y2", matched: false, at: "2026-12-11T13:06:00" },
  { id: "s3", sender: "Rocket", text: "Tk 500.00 received. TxnID R4K8L1.", amount: 500, trxId: "R4K8L1", matched: true, at: "2026-12-11T10:31:00" },
  { id: "s4", sender: "bKash", text: "You have received Tk 3,200.00 from 01898765432. TrxID 7ZZ4Q9.", amount: 3200, trxId: "7ZZ4Q9", matched: true, at: "2026-12-10T19:15:00" },
];
