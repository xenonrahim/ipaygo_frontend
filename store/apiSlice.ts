import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";
import type { RootState } from "./store";
import { logout, type User, type UserRole } from "./authSlice";

export interface UserUpstreamResponse {
  user_id: number;
  name: string;
  synced: boolean;
  upstream_member_id: string;
  upstream_username: string;
  upstream_public_key: string;
  upstream_access_key: string;
  upstream_sync_error: string;
  upstream_response: string;
}

export interface PermissionItem {
  name: string;
  description: string;
}

export interface RoleWithPermissions {
  name: UserRole;
  description: string;
  permissions: string[];
}

export interface LoginResponse {
  token: string;
  user: User;
  permissions: string[];
}

export interface SMTPConfig {
  enabled: boolean;
  host: string;
  port: number;
  username: string;
  password?: string;
  has_password?: boolean;
  from_name: string;
  from_email: string;
  encryption: "tls" | "ssl" | "none";
}

export interface BrandSettings {
  brand_name: string;
  tagline: string;
  logo_url: string;
  default_currency: string;
  accent_color: string;
  support_email: string;
  support_phone: string;
  website_url: string;
  address: string;
  footer_text: string;
  telegram_enabled?: boolean;
  telegram_link?: string;
}

export interface BlockedIP {
  id: number;
  ip: string;
  user_id?: number;
  user_name?: string;
  user_email?: string;
  user_role?: string;
  reason: string;
  endpoint: string;
  hits: number;
  blocked_at: string;
  expires_at?: string;
}

export interface WhitelistedIP {
  id: number;
  ip: string;
  note: string;
  created_by: string;
  created_at: string;
}

export interface PaymentIPRow {
  id: number;
  client_ip: string;
  merchant_name: string;
  method: string;
  amount: number;
  status: string;
  reference: string;
  created_at: string;
}

export type NoticeTone = "info" | "warning" | "success" | "danger";
export type NoticeAudience = "all" | "merchant" | "partner" | "agent";

export interface Notice {
  id: number;
  title: string;
  message: string;
  tone: NoticeTone;
  audience: NoticeAudience;
  is_active: boolean;
  created_by: number;
  created_at: string;
  updated_at: string;
}

export type TxnKind = "deposit" | "withdrawal" | "adjustment" | "transfer" | "reversal";
export type TxnStatus = "draft" | "pending" | "processing" | "completed" | "failed" | "cancelled" | "reversed";
export type MFSProvider = "bkash" | "nagad" | "rocket";
export type MFSType = "personal" | "merchant" | "agent";

export interface MFSProviderSetting {
  code: string;
  name: string;
  logo_url: string;
  is_active: boolean;
  personal_enabled: boolean;
  merchant_enabled: boolean;
  agent_enabled: boolean;
  min_amount: number;
  max_amount: number;
  daily_limit: number;
  personal_min_amount: number;
  personal_max_amount: number;
  personal_daily_limit: number;
  merchant_min_amount: number;
  merchant_max_amount: number;
  merchant_daily_limit: number;
  agent_min_amount: number;
  agent_max_amount: number;
  agent_daily_limit: number;
  updated_at: string;
}

export type MFSApprovalStatus = "pending" | "approved" | "rejected";

export interface MFSAccount {
  id: number;
  user_id: number;
  provider: MFSProvider;
  account_type: MFSType;
  number: string;
  label: string;
  status?: MFSApprovalStatus;
  is_active: boolean;
  min_amount: number;
  max_amount: number;
  daily_limit: number;
  created_at: string;
  owner_name?: string;
  owner_role?: UserRole;
  owner_balance?: number;
  owner_partner_name?: string | null;
  agg_online?: boolean;
  agg_balance?: number;
  agg_checked_at?: string;
  agg_error?: string;
}

export interface RateLimitConfig {
  enabled: boolean;
  globalRpm: string;
  windowSec: string;
  burstLimit: string;
  authLimit: string;
  paymentLimit: string;
  readLimit: string;
  /** Per merchant API key (H2H). Optional for configs saved before it existed. */
  apiEnabled?: boolean;
  h2hLimit?: string;
  apiWindowSec?: string;
  apiAction?: "http_429" | "soft_delay";
  action: "http_429" | "soft_delay" | "temp_ban";
  cooldownSec: string;
  sendHeaders: boolean;
}

export interface AggregatorConfig {
  id: number;
  name: string;
  code: string;
  base_url: string;
  member_id: string;
  sim_number: string;
  api_key: string;
  api_secret: string;
  webhook_secret: string;
  webhook_url?: string;
  webhook_events?: string[];
  channels: MFSProvider[];
  priority: "primary" | "backup" | "standby";
  active: boolean;
  created_at?: string;
  updated_at: string;
}

export interface TestAggregatorPayload {
  id: number;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  headers?: Record<string, string>;
  payload?: unknown;
}

export interface TestAggregatorResponse {
  ok: boolean;
  http_status: number;
  content_type?: string;
  method: string;
  url: string;
  duration_ms: number;
  curl?: string;
  response: unknown;
}

export interface UpstreamWebhookLog {
  id: number;
  aggregator_code: string;
  event: string;
  signature_valid: boolean;
  trxid: string;
  order_id: string;
  msisdn: string;
  amount: number;
  source_ip: string;
  payload: string;
  created_at: string;
}

export interface UpstreamHistoryEntry {
  id: number;
  mfs_account_id: number;
  aggregator_code: string;
  upstream_id: number;
  operator: string;
  account_type: string;
  msisdn: string;
  txn_id: string;
  direction: string;
  txn_type: string;
  amount: number;
  fee: number;
  counterparty: string;
  balance_after: number;
  source: string;
  upstream_created_at: number;
  created_at: string;
  updated_at: string;
}

export interface UpstreamErrorLog {
  id: number;
  aggregator_code: string;
  action: string;
  method: string;
  url: string;
  http_status: number;
  source_ip?: string;
  error_message: string;
  request_headers?: string;
  request_body: string;
  response_body: string;
  created_at: string;
}

export interface GatewayRoutingConfig {
  autoForward: boolean;
  routingMode: "primary_failover" | "channel_based" | "round_robin";
}

export type GatewayOptionMode = "all" | "option1" | "option2";

export interface EnvironmentConfig {
  maintenance: boolean;
  testMode: boolean;
  gatewayAllMethods?: boolean;
  gatewayDirectMethod?: boolean;
  gatewayOptionMode?: GatewayOptionMode;
  h2hEnabled?: boolean;
  senderNumberPopup?: boolean;
  requireAggregatorOnline?: boolean;
  trxEditEnabled?: boolean;
  trxEditDelayMinutes?: number;
  panelHistorySyncIntervalSeconds?: number;
  trxVerifyDelaySeconds?: number;
}

export interface PaymentSession {
  id: number;
  token: string;
  kind?: string;
  merchant_id: number;
  merchant_name: string;
  transaction_id: number;
  reference: string;
  amount: number;
  method: string;
  mfs_type: string;
  mfs_number: string;
  from_number?: string;
  note: string;
  redirect_url: string;
  success_url?: string;
  expires_at?: string;
  trx_id: string;
  status: string;
  test_mode: boolean;
  created_at: string;
}

export interface DeveloperConfigPayload {
  mode: "live" | "sandbox";
  keys: {
    id: string;
    label: string;
    keyType: "publishable" | "secret" | "authorized";
    mode: "live" | "sandbox";
    value: string;
    created: string;
  }[];
  webhooks: {
    id: string;
    url: string;
    secret: string;
    events: string[];
    active: boolean;
    created: string;
  }[];
  ipWhitelist: string[];
  logs: {
    id: string;
    webhookId?: string;
    event: string;
    url: string;
    status: number;
    delivered?: boolean;
    latencyMs: number;
    requestHeaders?: Record<string, string>;
    requestBody?: string;
    responseHeaders?: Record<string, string>;
    responseBody?: string;
    error?: string;
    at: string;
  }[];
}

export interface MFSBalanceResponse {
  success: boolean;
  balance: number;
  bank: string;
  member_id: string;
  sim_number: string;
  sim_type: string;
  ready: boolean;
  time: string;
}

export interface MFSStatusResponse {
  success: boolean;
  active: boolean;
  ready: boolean;
  service: string;
  bank: string;
  member_id: string;
  sim_number: string;
  sim_type: string;
  time: string;
}

export interface MFSHistoryItem {
  id: number;
  operator: string;
  account_type: string;
  msisdn: string;
  txn_id: string;
  direction: string;
  txn_type: string;
  amount: number;
  fee: number;
  counterparty: string;
  balance_after: number;
  source: string;
  created_at: number;
}

export interface MFSHistoryResponse {
  success: boolean;
  bank: string;
  count: number;
  history: MFSHistoryItem[];
  member_id: string;
  sim_number: string;
  sim_type: string;
}

export interface MFSTransferPayload {
  id: number;
  order_id?: string;
  amount: number;
  receiver: string;
  reference?: string;
}

export interface MFSCashOutPayload {
  id: number;
  amount: number;
  receiver: string;
}

export interface MFSTransferResponse {
  success: boolean;
  bank: string;
  sim_type: string;
  sim_number: string;
  receiver: string;
  amount: number;
  trxid: string;
  balance: number;
  time: string;
  fee: number;
  commission: number;
  order_id?: string;
}

export interface MFSLookupResult {
  number: string;
  provider: MFSProvider;
  account_type: MFSType;
  owner_id: number;
  owner_name: string;
  owner_role: UserRole;
}

export interface ChargeRates {
  deposit_charge_pct: number;
  withdraw_charge_pct: number;
  deposit_commission_pct: number;
  withdraw_commission_pct: number;
}

export interface RoleCharge extends ChargeRates {
  role_name: string;
  updated_at: string;
}

export interface RoleMFSCharge extends ChargeRates {
  role_name: string;
  provider: MFSProvider;
  mfs_type: MFSType;
  updated_at: string;
}

export interface UserMFSCharge extends ChargeRates {
  user_id: number;
  provider: MFSProvider;
  mfs_type: MFSType;
  updated_at: string;
}

export interface PartnerLimitItem {
  provider: MFSProvider;
  mfs_type: MFSType;
  deposit_commission_pct: number;
  withdraw_commission_pct: number;
}

export interface ProviderProfitRow {
  provider: string;
  mfs_type: string;
  count: number;
  volume: number;
  charges: number;
  commissions: number;
  profit: number;
}

export interface ProfitSummary {
  total_volume: number;
  total_charges: number;
  total_commissions: number;
  net_admin_profit: number;
  transaction_count: number;
  breakdown: ProviderProfitRow[];
  recent: BalanceTransaction[];
}

export interface BalanceTransaction {
  id: number;
  reference: string;
  user_id: number;
  user_name: string;
  user_role: UserRole;
  kind: TxnKind;
  type: "credit" | "debit";
  status: TxnStatus;
  method: string;
  amount: number;
  balance_before?: number;
  balance_after: number;
  held_after: number;
  note: string;
  /** The reviewer's own note, kept apart from the requester's `note`. */
  review_note?: string;
  /** Amount the account actually gains or gives up, charge included. */
  net_amount?: number;
  reversal_of?: number | null;
  /** The other leg of a transfer. */
  linked_id?: number | null;
  submitted_at?: string | null;
  settled_at?: string | null;
  requested_by?: number | null;
  requested_by_name?: string | null;
  created_by?: number | null;
  created_by_name?: string | null;
  reviewed_by?: number | null;
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
  counterparty_id?: number | null;
  counterparty_name?: string | null;
  counterparty_role?: UserRole | null;
  mfs_number?: string;
  mfs_provider?: string;
  mfs_type?: string;
  from_number?: string;
  trx_id?: string;
  charge_amount?: number;
  commission_amount?: number;
  admin_profit?: number;
  mirror_of?: number | null;
  created_at: string;
}

export interface TxnResult {
  user: User;
  transaction: BalanceTransaction;
}

export interface ClientIPInfo {
  ip: string;
  country?: string;
  country_code?: string;
  region?: string;
  city?: string;
  isp?: string;
}

export interface CronJobInfo {
  id: string;
  name: string;
  description: string;
  interval_seconds: number;
  min_seconds: number;
  max_seconds: number;
  enabled: boolean;
  editable: boolean;
  runnable: boolean;
  last_run_at?: string;
  next_run_at?: string;
  last_duration_ms: number;
  run_count: number;
  last_note?: string;
}

export interface MoveInput {
  id: number;
  amount: number;
  method?: string;
  mfs_type?: MFSType;
  note?: string;
  mfs_number?: string;
  /** Park the request without moving money or entering the review queue. */
  draft?: boolean;
}

/** Fields of a draft that can still be changed before it is submitted. */
export interface DraftPatch {
  id: number;
  amount?: number;
  method?: string;
  mfs_type?: MFSType;
  note?: string;
  mfs_number?: string;
}

/** A partner funding, or clawing back from, one of its own agents. */
export interface TransferInput {
  /** The agent whose balance changes. */
  id: number;
  direction?: "add" | "withdraw";
  amount: number;
  note?: string;
  /** Reviewers only: fund from an account other than their own. */
  from_id?: number;
}

export interface TxnFilter {
  limit?: number;
  offset?: number;
  /** One status, or several comma-separated. */
  status?: TxnStatus | "";
  kind?: TxnKind | "";
  user_id?: number;
  created_by?: number;
  /** Matches reference, note, MFS number or account name. */
  q?: string;
  /** YYYY-MM-DD, inclusive. */
  from?: string;
  to?: string;
}

/** Totals for the rows a filter matched. */
export interface TransactionSessionDetail {
  id: number;
  token: string;
  merchant_id: number;
  merchant_name: string;
  transaction_id: number;
  reference: string;
  amount: number;
  method: string;
  mfs_type: string;
  method_locked: boolean;
  mfs_number: string;
  from_number: string;
  trx_id: string;
  status: string;
  client_ip: string;
  client_country?: string;
  user_agent?: string;
  note?: string;
  redirect_url?: string;
  success_url?: string;
  expires_at?: string | null;
  test_mode: boolean;
  created_at: string;
  updated_at: string;
}

export interface TransactionGeoDetail {
  ip: string;
  country?: string;
  country_code?: string;
  region?: string;
  city?: string;
  isp?: string;
}

export interface TransactionUpstreamTrace {
  http_status: number;
  curl: string;
  request_body: string;
  response_body: string;
}

export interface TransactionDetailsResponse {
  transaction: BalanceTransaction;
  session?: TransactionSessionDetail;
  geo?: TransactionGeoDetail;
  upstream?: TransactionUpstreamTrace;
}

export interface TxnTotals {
  count: number;
  credit_amount: number;
  debit_amount: number;
  charge_total: number;
  commission_total: number;
  admin_profit: number;
}

export interface TxnPage {
  transactions: BalanceTransaction[];
  total: number;
  totals?: TxnTotals;
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  partner_id?: number | null;
  kyc_business?: string;
  kyc_phone?: string;
  kyc_nid?: string;
  kyc_status?: "verified" | "pending";
  redirect_url?: string;
  credit_limit?: number;
  is_active?: boolean;
  deposit_charge_pct?: number;
  withdraw_charge_pct?: number;
}

/** Builds the ledger query string, leaving out anything unset. */
function txnQuery(f?: TxnFilter | null | void): string {
  if (!f) return "";
  const search = new URLSearchParams();
  const put = (k: string, v: unknown) => {
    if (v !== undefined && v !== null && v !== "") search.set(k, String(v));
  };
  put("limit", f.limit);
  put("offset", f.offset);
  put("status", f.status);
  put("kind", f.kind);
  put("user_id", f.user_id);
  put("created_by", f.created_by);
  put("q", f.q);
  put("from", f.from);
  put("to", f.to);
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081";
export const API_BASE_URL = baseUrl;

const rawBaseQuery = fetchBaseQuery({
  baseUrl,
  cache: "no-store",
  timeout: 15000,
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.token;
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    return headers;
  },
});

const isTransientError = (err: FetchBaseQueryError | undefined) => {
  if (!err) return false;
  if (err.status === "FETCH_ERROR" || err.status === "TIMEOUT_ERROR") return true;
  return typeof err.status === "number" && (err.status === 502 || err.status === 503 || err.status === 504);
};

const baseQueryWithAuth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  const method = typeof args === "string" ? "GET" : (args.method ?? "GET").toUpperCase();
  const maxRetries = method === "GET" ? 2 : 0;
  let result = await rawBaseQuery(args, api, extraOptions);
  for (let attempt = 0; attempt < maxRetries && isTransientError(result.error); attempt++) {
    await new Promise((r) => setTimeout(r, attempt === 0 ? 600 : 1500));
    result = await rawBaseQuery(args, api, extraOptions);
  }
  const url = typeof args === "string" ? args : args.url;
  if (result.error && result.error.status === 401 && !url.includes("/api/auth/login")) {
    api.dispatch(logout());
  }
  return result;
};

export const apiSlice = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithAuth,
  refetchOnMountOrArgChange: true,
  refetchOnFocus: true,
  refetchOnReconnect: true,
  tagTypes: ["Users", "Roles", "Me", "Ledger", "MFS", "MFSProviders", "Charges", "Settings", "Gateway", "Developer", "BrandSettings", "Notices", "UserNotifications", "SMTP", "CronJobs"],
  endpoints: (builder) => ({
    getHealth: builder.query<{ status: string; database?: string }, void>({
      query: () => "/health",
    }),
    login: builder.mutation<LoginResponse, { email: string; password: string }>({
      query: (body) => ({
        url: "/api/auth/login",
        method: "POST",
        body,
      }),
    }),
    getCaptcha: builder.query<
      { captcha_id: string; image: string; expires_in: number },
      void
    >({
      query: () => "/api/auth/captcha",
      keepUnusedDataFor: 0,
    }),
    register: builder.mutation<
      LoginResponse,
      {
        name: string;
        email: string;
        password: string;
        role: "merchant" | "partner" | "agent";
        partner_id?: number | null;
        kyc_phone: string;
        kyc_nid: string;
        kyc_business?: string;
        kyc_photo?: string;
        kyc_document?: string;
        captcha_id: string;
        captcha_answer: string;
      }
    >({
      query: (body) => ({
        url: "/api/auth/register",
        method: "POST",
        body,
      }),
    }),
    getPublicPartners: builder.query<{ partners: { id: number; name: string }[] }, void>({
      query: () => "/api/auth/partners",
    }),
    getClientIPInfo: builder.query<ClientIPInfo, void>({
      query: () => "/api/auth/ip-info",
    }),
    getCronJobs: builder.query<{ cron_jobs: CronJobInfo[] }, void>({
      query: () => "/api/system/cron-jobs",
      providesTags: ["CronJobs"],
    }),
    updateCronJob: builder.mutation<
      { cron_job: CronJobInfo },
      { id: string; interval_seconds?: number; enabled?: boolean }
    >({
      query: ({ id, ...body }) => ({
        url: `/api/system/cron-jobs/${encodeURIComponent(id)}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: ["CronJobs", "Settings"],
    }),
    runCronJob: builder.mutation<{ cron_job?: CronJobInfo; ok?: boolean }, string>({
      query: (id) => ({
        url: `/api/system/cron-jobs/${encodeURIComponent(id)}/run`,
        method: "POST",
      }),
      invalidatesTags: ["CronJobs"],
    }),
    submitKYC: builder.mutation<
      { user: User },
      { kyc_phone: string; kyc_nid: string; kyc_business?: string; kyc_photo?: string; kyc_document?: string }
    >({
      query: (body) => ({
        url: "/api/auth/kyc",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Me", "Users"],
    }),
    updateProfile: builder.mutation<
      { user: User },
      { name?: string; avatar_url?: string; redirect_url?: string; success_url?: string }
    >({
      query: (body) => ({
        url: "/api/auth/profile",
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Me", "Users"],
    }),
    changePassword: builder.mutation<
      { ok: boolean; token?: string },
      { current_password: string; new_password: string }
    >({
      query: (body) => ({
        url: "/api/auth/change-password",
        method: "POST",
        body,
      }),
    }),
    forgotPassword: builder.mutation<
      { ok: boolean; message: string; reset_code?: string; email_sent?: boolean },
      { email: string }
    >({
      query: (body) => ({
        url: "/api/auth/forgot-password",
        method: "POST",
        body,
      }),
    }),
    resetPassword: builder.mutation<
      { ok: boolean },
      { email: string; code: string; new_password: string }
    >({
      query: (body) => ({
        url: "/api/auth/reset-password",
        method: "POST",
        body,
      }),
    }),
    reviewKYC: builder.mutation<
      { user: User },
      {
        id: number;
        status: "verified" | "rejected" | "pending";
        note?: string;
        partner_id?: number | null;
        kyc_phone?: string;
        kyc_nid?: string;
        kyc_business?: string;
        kyc_photo?: string;
        kyc_document?: string;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/api/users/${id}/kyc`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Users", "Me"],
    }),
    getMe: builder.query<{ user: User; permissions: string[] }, void>({
      query: () => "/api/auth/me",
      providesTags: ["Me"],
    }),
    refreshSession: builder.mutation<LoginResponse, void>({
      query: () => ({
        url: "/api/auth/refresh",
        method: "POST",
      }),
    }),
    getMyCharges: builder.query<
      {
        charges: Array<
          ChargeRates & {
            provider: MFSProvider;
            mfs_type: MFSType;
          }
        >;
      },
      void
    >({
      query: () => "/api/auth/my-charges",
      providesTags: ["Charges", "Me"],
    }),
    getUsers: builder.query<
      { users: User[] },
      { role?: string; partner_id?: number } | void
    >({
      query: (params) => {
        const search = new URLSearchParams();
        if (params?.role) search.set("role", params.role);
        if (params?.partner_id) search.set("partner_id", String(params.partner_id));
        const qs = search.toString();
        return `/api/users${qs ? `?${qs}` : ""}`;
      },
      providesTags: ["Users"],
    }),
    createUser: builder.mutation<{ user: User }, CreateUserInput>({
      query: (body) => ({
        url: "/api/users",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Users"],
    }),
    updateUserStatus: builder.mutation<
      { user: User },
      { id: number; is_active: boolean }
    >({
      query: ({ id, is_active }) => ({
        url: `/api/users/${id}/status`,
        method: "PATCH",
        body: { is_active },
      }),
      invalidatesTags: ["Users"],
    }),
    getUser: builder.query<{ user: User }, number>({
      query: (id) => `/api/users/${id}`,
      providesTags: ["Users"],
    }),
    updateUser: builder.mutation<
      { user: User },
      { id: number; name?: string; role?: UserRole; partner_id?: number | null; is_active?: boolean }
    >({
      query: ({ id, ...body }) => ({
        url: `/api/users/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Users"],
    }),
    deleteUser: builder.mutation<{ deleted: boolean; id: number }, number>({
      query: (id) => ({
        url: `/api/users/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Users"],
    }),
    setUserPassword: builder.mutation<
      { ok: boolean; message: string },
      { id: number; password: string }
    >({
      query: ({ id, password }) => ({
        url: `/api/users/${id}/password`,
        method: "PUT",
        body: { password },
      }),
    }),
    getUserUpstream: builder.query<UserUpstreamResponse, number>({
      query: (id) => `/api/users/${id}/upstream`,
      providesTags: ["Users"],
    }),
    syncUserUpstream: builder.mutation<
      { user: User; synced: boolean; error?: string },
      { id: number; password?: string }
    >({
      query: ({ id, password }) => ({
        url: `/api/users/${id}/sync-upstream`,
        method: "POST",
        body: password ? { password } : {},
      }),
      invalidatesTags: ["Users"],
    }),
    getPartnerAgents: builder.query<{ agents: User[] }, number>({
      query: (partnerId) => `/api/partners/${partnerId}/agents`,
      providesTags: ["Users"],
    }),
    getMerchantAgents: builder.query<
      { merchant_id: number; agent_ids: number[] },
      number
    >({
      query: (merchantId) => `/api/merchants/${merchantId}/agents`,
      providesTags: ["Users"],
    }),
    setMerchantAgents: builder.mutation<
      { merchant_id: number; agent_ids: number[] },
      { merchantId: number; agent_ids: number[] }
    >({
      query: ({ merchantId, agent_ids }) => ({
        url: `/api/merchants/${merchantId}/agents`,
        method: "PUT",
        body: { agent_ids },
      }),
      invalidatesTags: ["Users"],
    }),
    adjustBalance: builder.mutation<
      { user: User; transaction: BalanceTransaction },
      { id: number; direction: "add" | "withdraw"; amount: number; note?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/api/users/${id}/balance`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Users", "Ledger"],
    }),
    setCreditLimit: builder.mutation<{ user: User }, { id: number; credit_limit: number }>({
      query: ({ id, credit_limit }) => ({
        url: `/api/users/${id}/credit-limit`,
        method: "PUT",
        body: { credit_limit },
      }),
      invalidatesTags: ["Users"],
    }),
    getTransactions: builder.query<TxnPage, TxnFilter | void>({
      query: (params) => `/api/transactions${txnQuery(params)}`,
      providesTags: ["Ledger"],
    }),
    getTransactionDetails: builder.query<TransactionDetailsResponse, number>({
      query: (id) => `/api/transactions/${id}/details`,
      providesTags: ["Ledger"],
    }),
    requestDeposit: builder.mutation<TxnResult, MoveInput>({
      query: ({ id, ...body }) => ({
        url: `/api/users/${id}/deposit`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Users", "Ledger"],
    }),
    requestWithdrawal: builder.mutation<TxnResult, MoveInput>({
      query: ({ id, ...body }) => ({
        url: `/api/users/${id}/withdraw`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Users", "Ledger"],
    }),
    transferBalance: builder.mutation<
      { user: User; from: User; to: User; transaction: BalanceTransaction },
      TransferInput
    >({
      query: ({ id, ...body }) => ({
        url: `/api/users/${id}/transfer`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Users", "Ledger"],
    }),
    updateDraft: builder.mutation<TxnResult, DraftPatch>({
      query: ({ id, ...body }) => ({
        url: `/api/transactions/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Ledger"],
    }),
    submitDraft: builder.mutation<TxnResult, number>({
      query: (id) => ({ url: `/api/transactions/${id}/submit`, method: "POST" }),
      invalidatesTags: ["Users", "Ledger"],
    }),
    deleteDraft: builder.mutation<{ deleted: number }, number>({
      query: (id) => ({ url: `/api/transactions/${id}`, method: "DELETE" }),
      invalidatesTags: ["Ledger"],
    }),
    cancelTransaction: builder.mutation<TxnResult, { id: number; reason?: string }>({
      query: ({ id, reason }) => ({
        url: `/api/transactions/${id}/cancel`,
        method: "POST",
        body: { reason },
      }),
      invalidatesTags: ["Users", "Ledger"],
    }),
    approveTransaction: builder.mutation<
      TxnResult,
      number | { id: number; note?: string; from_number?: string; trx_id?: string }
    >({
      query: (arg) => {
        const { id, note, from_number, trx_id } =
          typeof arg === "number" ? { id: arg, note: undefined, from_number: undefined, trx_id: undefined } : arg;
        return {
          url: `/api/transactions/${id}/approve`,
          method: "POST",
          body: { note, from_number, trx_id },
        };
      },
      invalidatesTags: ["Users", "Ledger"],
    }),
    rejectTransaction: builder.mutation<TxnResult, { id: number; reason?: string }>({
      query: ({ id, reason }) => ({
        url: `/api/transactions/${id}/reject`,
        method: "POST",
        body: { reason },
      }),
      invalidatesTags: ["Users", "Ledger"],
    }),
    bulkRejectTransactions: builder.mutation<
      { ok: boolean; rejected: number; skipped: number },
      { ids: number[]; reason?: string }
    >({
      query: (body) => ({
        url: "/api/transactions/bulk-reject",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Users", "Ledger"],
    }),
    updateTransactionTrxId: builder.mutation<
      { ok: boolean; trx_id: string; status: string },
      { id: number; trx_id: string }
    >({
      query: ({ id, trx_id }) => ({
        url: `/api/transactions/${id}/trx-id`,
        method: "PATCH",
        body: { trx_id },
      }),
      invalidatesTags: ["Users", "Ledger"],
    }),
    reverifyTransaction: builder.mutation<
      { ok: boolean; verified: boolean; message: string },
      number
    >({
      query: (id) => ({
        url: `/api/transactions/${id}/reverify`,
        method: "POST",
      }),
      invalidatesTags: ["Users", "Ledger"],
    }),
    retryTransaction: builder.mutation<
      { ok: boolean; message: string },
      number
    >({
      query: (id) => ({
        url: `/api/transactions/${id}/retry`,
        method: "POST",
      }),
      invalidatesTags: ["Users", "Ledger"],
    }),
    reverseTransaction: builder.mutation<TxnResult, { id: number; note?: string }>({
      query: ({ id, note }) => ({
        url: `/api/transactions/${id}/reverse`,
        method: "POST",
        body: { note },
      }),
      invalidatesTags: ["Users", "Ledger"],
    }),
    getUserTransactions: builder.query<TxnPage, number | ({ id: number } & TxnFilter)>({
      query: (arg) => {
        const { id, ...filter } = typeof arg === "number" ? { id: arg } : arg;
        return `/api/users/${id}/transactions${txnQuery(filter)}`;
      },
      providesTags: ["Ledger"],
    }),
    getMFSProviders: builder.query<{ providers: MFSProviderSetting[] }, void>({
      query: () => "/api/mfs/providers",
      providesTags: ["MFSProviders"],
    }),
    upsertMFSProvider: builder.mutation<
      { provider: MFSProviderSetting },
      {
        code: string;
        name: string;
        logo_url: string;
        is_active: boolean;
        personal_enabled?: boolean;
        merchant_enabled?: boolean;
        agent_enabled?: boolean;
        min_amount?: number;
        max_amount?: number;
        daily_limit?: number;
        personal_min_amount?: number;
        personal_max_amount?: number;
        personal_daily_limit?: number;
        merchant_min_amount?: number;
        merchant_max_amount?: number;
        merchant_daily_limit?: number;
        agent_min_amount?: number;
        agent_max_amount?: number;
        agent_daily_limit?: number;
      }
    >({
      query: ({ code, ...body }) => ({
        url: `/api/mfs/providers/${encodeURIComponent(code)}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: ["MFSProviders"],
    }),
    getAllMFS: builder.query<{ accounts: MFSAccount[] }, { provider?: string } | void>({
      query: (params) => {
        const qs = params?.provider ? `?provider=${encodeURIComponent(params.provider)}` : "";
        return `/api/mfs${qs}`;
      },
      providesTags: ["MFS"],
    }),
    getUserMFS: builder.query<{ accounts: MFSAccount[] }, number>({
      query: (id) => `/api/users/${id}/mfs`,
      providesTags: ["MFS"],
    }),
    addUserMFS: builder.mutation<
      { account: MFSAccount },
      {
        userId: number;
        provider: MFSProvider;
        account_type?: MFSType;
        number: string;
        label?: string;
        min_amount?: number;
        max_amount?: number;
        daily_limit?: number;
        personal_min_amount?: number;
        personal_max_amount?: number;
        personal_daily_limit?: number;
        merchant_min_amount?: number;
        merchant_max_amount?: number;
        merchant_daily_limit?: number;
        agent_min_amount?: number;
        agent_max_amount?: number;
        agent_daily_limit?: number;
      }
    >({
      query: ({ userId, ...body }) => ({
        url: `/api/users/${userId}/mfs`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["MFS"],
    }),
    toggleMFS: builder.mutation<
      { account: MFSAccount },
      { id: number; is_active: boolean; status?: MFSApprovalStatus }
    >({
      query: ({ id, is_active, status }) => ({
        url: `/api/mfs/${id}`,
        method: "PATCH",
        body: status ? { is_active, status } : { is_active },
      }),
      invalidatesTags: ["MFS"],
    }),
    updateMFSLimits: builder.mutation<
      { account: MFSAccount },
      { id: number; min_amount: number; max_amount: number; daily_limit: number }
    >({
      query: ({ id, ...body }) => ({
        url: `/api/mfs/${id}/limits`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["MFS"],
    }),
    deleteMFS: builder.mutation<{ ok: boolean }, number>({
      query: (id) => ({
        url: `/api/mfs/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["MFS"],
    }),
    lookupMFS: builder.query<MFSLookupResult, string>({
      query: (number) => `/api/mfs/lookup?number=${encodeURIComponent(number)}`,
    }),
    checkMFSBalance: builder.mutation<MFSBalanceResponse, number>({
      query: (id) => ({
        url: `/api/mfs/${id}/balance`,
        method: "GET",
      }),
    }),
    checkMFSStatus: builder.mutation<MFSStatusResponse, number>({
      query: (id) => ({
        url: `/api/mfs/${id}/status`,
        method: "GET",
      }),
    }),
    getMFSHistory: builder.mutation<
      MFSHistoryResponse,
      { id: number; limit?: number; trxid?: string }
    >({
      query: ({ id, limit = 20, trxid }) => {
        const qs = new URLSearchParams({ limit: String(limit) });
        if (trxid?.trim()) qs.set("trxid", trxid.trim());
        return {
          url: `/api/mfs/${id}/history?${qs.toString()}`,
          method: "GET",
        };
      },
    }),
    transferMFS: builder.mutation<MFSTransferResponse, MFSTransferPayload>({
      query: ({ id, ...body }) => ({
        url: `/api/mfs/${id}/transfer`,
        method: "POST",
        body,
      }),
    }),
    cashOutMFS: builder.mutation<MFSTransferResponse, MFSCashOutPayload>({
      query: ({ id, ...body }) => ({
        url: `/api/mfs/${id}/cash-out`,
        method: "POST",
        body,
      }),
    }),
    impersonate: builder.mutation<LoginResponse, number>({
      query: (id) => ({
        url: `/api/users/${id}/impersonate`,
        method: "POST",
      }),
    }),
    getRoles: builder.query<
      { roles: RoleWithPermissions[]; permissions: PermissionItem[] },
      void
    >({
      query: () => "/api/roles",
      providesTags: ["Roles"],
    }),
    createRole: builder.mutation<
      { role: RoleWithPermissions },
      { name: string; description?: string; permissions?: string[] }
    >({
      query: (body) => ({
        url: "/api/roles",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Roles"],
    }),
    updateRole: builder.mutation<
      { role: RoleWithPermissions },
      { currentName: string; name?: string; description?: string }
    >({
      query: ({ currentName, ...body }) => ({
        url: `/api/roles/${encodeURIComponent(currentName)}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Roles", "Users"],
    }),
    deleteRole: builder.mutation<{ ok: boolean }, string>({
      query: (role) => ({
        url: `/api/roles/${encodeURIComponent(role)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Roles"],
    }),
    getRoleCharges: builder.query<{ charges: RoleCharge[] }, void>({
      query: () => "/api/charges/defaults",
      providesTags: ["Charges"],
    }),
    updateRoleCharges: builder.mutation<
      { charge: RoleCharge },
      { role: string } & ChargeRates
    >({
      query: ({ role, ...body }) => ({
        url: `/api/charges/defaults/${encodeURIComponent(role)}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Charges"],
    }),
    updateUserCharges: builder.mutation<
      { user: User },
      { id: number } & ChargeRates
    >({
      query: ({ id, ...body }) => ({
        url: `/api/users/${id}/charges`,
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Users"],
    }),
    getProfitSummary: builder.query<ProfitSummary, void>({
      query: () => "/api/charges/profit",
      providesTags: ["Ledger", "Charges"],
    }),
    getRoleMFSCharges: builder.query<{ charges: RoleMFSCharge[] }, string | void>({
      query: (role) => `/api/charges/mfs-defaults${role ? `?role=${encodeURIComponent(role)}` : ""}`,
      providesTags: ["Charges"],
    }),
    upsertRoleMFSCharge: builder.mutation<
      { charge: RoleMFSCharge },
      { role_name: string; provider: MFSProvider; mfs_type: MFSType } & ChargeRates
    >({
      query: (body) => ({
        url: "/api/charges/mfs-defaults",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Charges"],
    }),
    deleteRoleMFSCharge: builder.mutation<
      { ok: boolean },
      { role_name: string; provider: MFSProvider; mfs_type: MFSType }
    >({
      query: ({ role_name, provider, mfs_type }) => ({
        url: `/api/charges/mfs-defaults?role_name=${encodeURIComponent(role_name)}&provider=${encodeURIComponent(provider)}&mfs_type=${encodeURIComponent(mfs_type)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Charges"],
    }),
    getUserMFSCharges: builder.query<
      { charges: UserMFSCharge[]; partner_limits?: PartnerLimitItem[] },
      number
    >({
      query: (id) => `/api/users/${id}/mfs-charges`,
      providesTags: ["Charges"],
    }),
    upsertUserMFSCharge: builder.mutation<
      { charge: UserMFSCharge },
      { id: number; provider: MFSProvider; mfs_type: MFSType } & ChargeRates
    >({
      query: ({ id, ...body }) => ({
        url: `/api/users/${id}/mfs-charges`,
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Charges"],
    }),
    deleteUserMFSCharge: builder.mutation<
      { ok: boolean },
      { id: number; provider: MFSProvider; mfs_type: MFSType }
    >({
      query: ({ id, provider, mfs_type }) => ({
        url: `/api/users/${id}/mfs-charges?provider=${encodeURIComponent(provider)}&mfs_type=${encodeURIComponent(mfs_type)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Charges"],
    }),
    getPartnerAgentMFSCharges: builder.query<
      { charges: RoleMFSCharge[]; partner_limits: PartnerLimitItem[] },
      number
    >({
      query: (partnerId) => `/api/partners/${partnerId}/agent-mfs-charges`,
      providesTags: ["Charges"],
    }),
    upsertPartnerAgentMFSCharge: builder.mutation<
      { charge: RoleMFSCharge },
      { partnerId: number; provider: MFSProvider; mfs_type: MFSType } & ChargeRates
    >({
      query: ({ partnerId, ...body }) => ({
        url: `/api/partners/${partnerId}/agent-mfs-charges`,
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Charges"],
    }),
    deletePartnerAgentMFSCharge: builder.mutation<
      { ok: boolean },
      { partnerId: number; provider: MFSProvider; mfs_type: MFSType }
    >({
      query: ({ partnerId, provider, mfs_type }) => ({
        url: `/api/partners/${partnerId}/agent-mfs-charges?provider=${encodeURIComponent(provider)}&mfs_type=${encodeURIComponent(mfs_type)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Charges"],
    }),
    updateRolePermissions: builder.mutation<
      { role: string; permissions: string[] },
      { role: string; permissions: string[] }
    >({
      query: ({ role, permissions }) => ({
        url: `/api/roles/${role}/permissions`,
        method: "PUT",
        body: { permissions },
      }),
      invalidatesTags: ["Roles", "Me"],
    }),
    getRateLimits: builder.query<{ rate_limits: RateLimitConfig }, void>({
      query: () => "/api/system/rate-limits",
      providesTags: ["Settings"],
    }),
    getDeveloperRateLimits: builder.query<{ rate_limits: RateLimitConfig }, void>({
      query: () => "/api/developers/rate-limits",
      providesTags: ["Settings"],
    }),
    saveRateLimits: builder.mutation<{ rate_limits: RateLimitConfig }, RateLimitConfig>({
      query: (body) => ({
        url: "/api/system/rate-limits",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Settings"],
    }),
    getBlockedIPs: builder.query<{ blocked_ips: BlockedIP[] }, void>({
      query: () => "/api/system/blocked-ips",
      providesTags: ["Settings"],
    }),
    blockIP: builder.mutation<
      { blocked_ip: BlockedIP },
      { ip: string; reason?: string; duration_sec?: number; user_name?: string }
    >({
      query: (body) => ({
        url: "/api/system/blocked-ips",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Settings"],
    }),
    unblockIP: builder.mutation<
      { unblocked: boolean; permanent?: boolean },
      number | { id: number; permanent?: boolean }
    >({
      query: (arg) => {
        const id = typeof arg === "number" ? arg : arg.id;
        const perm = typeof arg === "object" && arg.permanent ? "?permanent=true" : "";
        return {
          url: `/api/system/blocked-ips/${id}${perm}`,
          method: "DELETE",
        };
      },
      invalidatesTags: ["Settings"],
    }),
    getWhitelistedIPs: builder.query<{ whitelisted_ips: WhitelistedIP[] }, void>({
      query: () => "/api/system/whitelisted-ips",
      providesTags: ["Settings"],
    }),
    whitelistIP: builder.mutation<{ whitelisted_ip: WhitelistedIP }, { ip: string; note?: string }>({
      query: (body) => ({
        url: "/api/system/whitelisted-ips",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Settings"],
    }),
    removeWhitelistedIP: builder.mutation<{ removed: boolean }, number>({
      query: (id) => ({
        url: `/api/system/whitelisted-ips/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Settings"],
    }),
    unblockAllIPs: builder.mutation<{ cleared: boolean }, { expired?: boolean } | void>({
      query: (arg) => ({
        url: arg?.expired ? "/api/system/blocked-ips?expired=true" : "/api/system/blocked-ips",
        method: "DELETE",
      }),
      invalidatesTags: ["Settings"],
    }),
    getPaymentIPs: builder.query<{ payment_ips: PaymentIPRow[] }, void>({
      query: () => "/api/system/payment-ips",
      providesTags: ["Settings", "Ledger"],
    }),
    getPublicEnvironment: builder.query<{ environment: EnvironmentConfig }, void>({
      query: () => "/api/environment",
      providesTags: ["Settings"],
    }),
    getEnvironment: builder.query<{ environment: EnvironmentConfig }, void>({
      query: () => "/api/system/environment",
      providesTags: ["Settings"],
    }),
    saveEnvironment: builder.mutation<{ environment: EnvironmentConfig }, EnvironmentConfig>({
      query: (body) => ({
        url: "/api/system/environment",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Settings"],
    }),
    initiatePayment: builder.mutation<
      { session: PaymentSession; payment_path: string; transaction: BalanceTransaction },
      {
        amount: number;
        method: string;
        mfs_type?: MFSType;
        mfs_number?: string;
        note?: string;
        redirect_url?: string;
        success_url?: string;
        timeout_seconds?: number;
        draft?: boolean;
      }
    >({
      query: (body) => ({
        url: "/api/payments/initiate",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Ledger"],
    }),
    getGatewayState: builder.query<
      { routing: GatewayRoutingConfig; aggregators: AggregatorConfig[] },
      void
    >({
      query: () => "/api/gateway/aggregators",
      providesTags: ["Gateway"],
    }),
    saveGatewayRouting: builder.mutation<{ routing: GatewayRoutingConfig }, GatewayRoutingConfig>({
      query: (body) => ({
        url: "/api/gateway/routing",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Gateway"],
    }),
    createAggregator: builder.mutation<
      { aggregator: AggregatorConfig },
      Omit<AggregatorConfig, "id" | "updated_at">
    >({
      query: (body) => ({
        url: "/api/gateway/aggregators",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Gateway"],
    }),
    updateAggregator: builder.mutation<
      { aggregator: AggregatorConfig },
      Partial<Omit<AggregatorConfig, "updated_at">> & { id: number }
    >({
      query: ({ id, ...body }) => ({
        url: `/api/gateway/aggregators/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Gateway"],
    }),
    deleteAggregator: builder.mutation<{ ok: boolean }, number>({
      query: (id) => ({
        url: `/api/gateway/aggregators/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Gateway"],
    }),
    testAggregator: builder.mutation<TestAggregatorResponse, TestAggregatorPayload>({
      query: ({ id, ...body }) => ({
        url: `/api/gateway/aggregators/${id}/test`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Gateway"],
    }),
    getUpstreamErrorLogs: builder.query<
      { logs: UpstreamErrorLog[]; total?: number; page?: number; limit?: number },
      { page?: number; limit?: number } | void
    >({
      query: (params) => {
        const search = new URLSearchParams();
        if (params?.page) search.set("page", String(params.page));
        if (params?.limit) search.set("limit", String(params.limit));
        const qs = search.toString();
        return qs ? `/api/gateway/error-logs?${qs}` : "/api/gateway/error-logs";
      },
      providesTags: ["Gateway"],
    }),
    deleteUpstreamErrorLog: builder.mutation<{ ok: boolean }, number>({
      query: (id) => ({
        url: `/api/gateway/error-logs/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Gateway"],
    }),
    clearUpstreamErrorLogs: builder.mutation<{ ok: boolean }, void>({
      query: () => ({
        url: "/api/gateway/error-logs",
        method: "DELETE",
      }),
      invalidatesTags: ["Gateway"],
    }),
    configureAggregatorWebhook: builder.mutation<
      { ok: boolean; aggregator: AggregatorConfig; response: unknown },
      { id: number; webhook_url: string; webhook_events: string[] }
    >({
      query: ({ id, ...body }) => ({
        url: `/api/gateway/aggregators/${id}/webhook`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Gateway"],
    }),
    getUpstreamWebhookLogs: builder.query<{ logs: UpstreamWebhookLog[] }, void>({
      query: () => "/api/gateway/webhook-logs",
      providesTags: ["Gateway"],
    }),
    clearUpstreamWebhookLogs: builder.mutation<{ ok: boolean }, void>({
      query: () => ({
        url: "/api/gateway/webhook-logs",
        method: "DELETE",
      }),
      invalidatesTags: ["Gateway"],
    }),
    getUpstreamHistoryEntries: builder.query<
      { entries: UpstreamHistoryEntry[]; total: number; page: number; limit: number },
      { search?: string; operator?: string; direction?: string; mfs_account_id?: number; page?: number; limit?: number } | void
    >({
      query: (params) => {
        const sp = new URLSearchParams();
        if (params?.search) sp.set("search", params.search);
        if (params?.operator) sp.set("operator", params.operator);
        if (params?.direction) sp.set("direction", params.direction);
        if (params?.mfs_account_id) sp.set("mfs_account_id", String(params.mfs_account_id));
        if (params?.page) sp.set("page", String(params.page));
        if (params?.limit) sp.set("limit", String(params.limit));
        const qs = sp.toString();
        return `/api/gateway/history-entries${qs ? `?${qs}` : ""}`;
      },
      providesTags: ["Gateway"],
    }),
    syncUpstreamHistoryEntries: builder.mutation<
      { ok: boolean; synced_count: number; accounts_synced: number },
      { mfs_account_id?: number; provider?: string; trxid?: string; limit?: number }
    >({
      query: (body) => ({
        url: "/api/gateway/history-entries/sync",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Gateway"],
    }),
    getDeveloperConfig: builder.query<{ config: DeveloperConfigPayload }, void>({
      query: () => "/api/developers/config",
      providesTags: ["Developer"],
    }),
    saveDeveloperConfig: builder.mutation<
      { config: DeveloperConfigPayload },
      DeveloperConfigPayload
    >({
      query: (body) => ({
        url: "/api/developers/config",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Developer"],
    }),
    testWebhook: builder.mutation<
      {
        log: DeveloperConfigPayload["logs"][number];
        logs: DeveloperConfigPayload["logs"];
      },
      { webhook_id?: string; url: string; secret?: string; event: string }
    >({
      query: (body) => ({
        url: "/api/developers/webhooks/test",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Developer"],
    }),
    verifyDeveloperKey: builder.mutation<
      {
        valid: boolean;
        merchant_id?: number;
        merchant_name?: string;
        key_label?: string;
        key_type?: string;
        mode?: string;
        is_active?: boolean;
        payment?: unknown;
        transaction?: unknown;
        payment_error?: string;
        error?: string;
      },
      { api_key: string; reference?: string; token?: string }
    >({
      query: (body) => ({
        url: "/api/developers/verify",
        method: "POST",
        body,
      }),
    }),
    getSandboxTransactions: builder.query<
      { transactions: PaymentSession[]; retention_hours: number },
      void
    >({
      query: () => "/api/developers/sandbox-transactions",
      providesTags: ["Developer"],
    }),
    clearSandboxTransactions: builder.mutation<{ ok: boolean }, void>({
      query: () => ({
        url: "/api/developers/sandbox-transactions",
        method: "DELETE",
      }),
      invalidatesTags: ["Developer"],
    }),
    getBrandSettings: builder.query<{ brand: BrandSettings }, void>({
      query: () => "/api/brand-settings",
      providesTags: ["BrandSettings"],
    }),
    saveBrandSettings: builder.mutation<{ brand: BrandSettings }, BrandSettings>({
      query: (body) => ({
        url: "/api/brand-settings",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["BrandSettings"],
    }),
    getNotices: builder.query<{ notices: Notice[] }, { all?: boolean } | void>({
      query: (params) => (params?.all ? "/api/notices?all=true" : "/api/notices"),
      providesTags: ["Notices"],
    }),
    createNotice: builder.mutation<
      { notice: Notice },
      { title: string; message: string; tone: NoticeTone; audience: NoticeAudience; is_active?: boolean }
    >({
      query: (body) => ({
        url: "/api/notices",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Notices"],
    }),
    updateNotice: builder.mutation<
      { notice: Notice },
      { id: number; title?: string; message?: string; tone?: NoticeTone; audience?: NoticeAudience; is_active?: boolean }
    >({
      query: ({ id, ...body }) => ({
        url: `/api/notices/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Notices"],
    }),
    deleteNotice: builder.mutation<{ deleted: number }, number>({
      query: (id) => ({
        url: `/api/notices/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Notices"],
    }),
    getUserNotifications: builder.query<
      {
        notifications: {
          id: number;
          user_id: number;
          title: string;
          body: string;
          tone: "info" | "success" | "warning" | "danger";
          link: string;
          txn_id?: number;
          is_read: boolean;
          created_at: string;
        }[];
        unread_count: number;
      },
      void
    >({
      query: () => "/api/user-notifications",
      providesTags: ["UserNotifications"],
    }),
    markUserNotificationRead: builder.mutation<{ ok: boolean }, number>({
      query: (id) => ({ url: `/api/user-notifications/${id}/read`, method: "POST" }),
      invalidatesTags: ["UserNotifications"],
    }),
    markAllUserNotificationsRead: builder.mutation<{ ok: boolean }, void>({
      query: () => ({ url: "/api/user-notifications/read-all", method: "POST" }),
      invalidatesTags: ["UserNotifications"],
    }),
    clearUserNotifications: builder.mutation<{ ok: boolean }, void>({
      query: () => ({ url: "/api/user-notifications", method: "DELETE" }),
      invalidatesTags: ["UserNotifications"],
    }),
    getSMTPSettings: builder.query<{ smtp: SMTPConfig }, void>({
      query: () => "/api/system/smtp",
      providesTags: ["SMTP"],
    }),
    saveSMTPSettings: builder.mutation<{ smtp: SMTPConfig }, SMTPConfig>({
      query: (body) => ({
        url: "/api/system/smtp",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["SMTP"],
    }),
    testSMTPSettings: builder.mutation<{ ok: boolean; message: string }, { to_email: string }>({
      query: (body) => ({
        url: "/api/system/smtp/test",
        method: "POST",
        body,
      }),
    }),
  }),
});

export const {
  useGetHealthQuery,
  useLoginMutation,
  useRegisterMutation,
  useLazyGetCaptchaQuery,
  useGetPublicPartnersQuery,
  useGetClientIPInfoQuery,
  useGetCronJobsQuery,
  useUpdateCronJobMutation,
  useRunCronJobMutation,
  useSubmitKYCMutation,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useReviewKYCMutation,
  useGetMeQuery,
  useRefreshSessionMutation,
  useGetMyChargesQuery,
  useGetUsersQuery,
  useCreateUserMutation,
  useUpdateUserStatusMutation,
  useGetUserQuery,
  useUpdateUserMutation,
  useDeleteUserMutation,
  useSetUserPasswordMutation,
  useGetUserUpstreamQuery,
  useSyncUserUpstreamMutation,
  useGetPartnerAgentsQuery,
  useGetMerchantAgentsQuery,
  useSetMerchantAgentsMutation,
  useAdjustBalanceMutation,
  useSetCreditLimitMutation,
  useGetTransactionsQuery,
  useGetTransactionDetailsQuery,
  useGetUserTransactionsQuery,
  useGetMFSProvidersQuery,
  useUpsertMFSProviderMutation,
  useGetAllMFSQuery,
  useGetUserMFSQuery,
  useAddUserMFSMutation,
  useToggleMFSMutation,
  useUpdateMFSLimitsMutation,
  useDeleteMFSMutation,
  useCheckMFSBalanceMutation,
  useCheckMFSStatusMutation,
  useGetMFSHistoryMutation,
  useTransferMFSMutation,
  useCashOutMFSMutation,
  useLazyLookupMFSQuery,
  useRequestDepositMutation,
  useRequestWithdrawalMutation,
  useTransferBalanceMutation,
  useUpdateDraftMutation,
  useSubmitDraftMutation,
  useDeleteDraftMutation,
  useCancelTransactionMutation,
  useApproveTransactionMutation,
  useRejectTransactionMutation,
  useBulkRejectTransactionsMutation,
  useUpdateTransactionTrxIdMutation,
  useReverifyTransactionMutation,
  useRetryTransactionMutation,
  useReverseTransactionMutation,
  useImpersonateMutation,
  useGetRolesQuery,
  useCreateRoleMutation,
  useUpdateRoleMutation,
  useDeleteRoleMutation,
  useUpdateRolePermissionsMutation,
  useGetRoleChargesQuery,
  useUpdateRoleChargesMutation,
  useUpdateUserChargesMutation,
  useGetProfitSummaryQuery,
  useGetRoleMFSChargesQuery,
  useUpsertRoleMFSChargeMutation,
  useDeleteRoleMFSChargeMutation,
  useGetUserMFSChargesQuery,
  useUpsertUserMFSChargeMutation,
  useDeleteUserMFSChargeMutation,
  useGetPartnerAgentMFSChargesQuery,
  useUpsertPartnerAgentMFSChargeMutation,
  useDeletePartnerAgentMFSChargeMutation,
  useGetRateLimitsQuery,
  useGetDeveloperRateLimitsQuery,
  useSaveRateLimitsMutation,
  useGetPublicEnvironmentQuery,
  useGetEnvironmentQuery,
  useSaveEnvironmentMutation,
  useInitiatePaymentMutation,
  useGetGatewayStateQuery,
  useSaveGatewayRoutingMutation,
  useCreateAggregatorMutation,
  useUpdateAggregatorMutation,
  useDeleteAggregatorMutation,
  useTestAggregatorMutation,
  useGetUpstreamErrorLogsQuery,
  useDeleteUpstreamErrorLogMutation,
  useClearUpstreamErrorLogsMutation,
  useConfigureAggregatorWebhookMutation,
  useGetUpstreamWebhookLogsQuery,
  useClearUpstreamWebhookLogsMutation,
  useGetUpstreamHistoryEntriesQuery,
  useSyncUpstreamHistoryEntriesMutation,
  useGetDeveloperConfigQuery,
  useSaveDeveloperConfigMutation,
  useTestWebhookMutation,
  useVerifyDeveloperKeyMutation,
  useGetSandboxTransactionsQuery,
  useClearSandboxTransactionsMutation,
  useGetBrandSettingsQuery,
  useSaveBrandSettingsMutation,
  useGetBlockedIPsQuery,
  useBlockIPMutation,
  useUnblockIPMutation,
  useUnblockAllIPsMutation,
  useGetWhitelistedIPsQuery,
  useWhitelistIPMutation,
  useRemoveWhitelistedIPMutation,
  useGetPaymentIPsQuery,
  useGetNoticesQuery,
  useCreateNoticeMutation,
  useUpdateNoticeMutation,
  useDeleteNoticeMutation,
  useGetUserNotificationsQuery,
  useMarkUserNotificationReadMutation,
  useMarkAllUserNotificationsReadMutation,
  useClearUserNotificationsMutation,
  useGetSMTPSettingsQuery,
  useSaveSMTPSettingsMutation,
  useTestSMTPSettingsMutation,
} = apiSlice;
