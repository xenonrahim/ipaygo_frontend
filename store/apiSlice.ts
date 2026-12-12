import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";
import type { RootState } from "./store";
import { logout, type User, type UserRole } from "./authSlice";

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

export type TxnKind = "deposit" | "withdrawal" | "adjustment" | "transfer" | "reversal";
export type TxnStatus = "draft" | "pending" | "completed" | "failed" | "cancelled" | "reversed";
export type MFSProvider = "bkash" | "nagad" | "rocket";
export type MFSType = "p2p" | "p2c" | "p2a";

export interface MFSProviderSetting {
  code: string;
  name: string;
  logo_url: string;
  is_active: boolean;
  updated_at: string;
}

export interface MFSAccount {
  id: number;
  user_id: number;
  provider: MFSProvider;
  account_type: MFSType;
  number: string;
  label: string;
  is_active: boolean;
  created_at: string;
  owner_name?: string;
  owner_role?: UserRole;
  owner_balance?: number;
  owner_partner_name?: string | null;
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

const rawBaseQuery = fetchBaseQuery({
  baseUrl,
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.token;
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    return headers;
  },
});

const baseQueryWithAuth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  const result = await rawBaseQuery(args, api, extraOptions);
  const url = typeof args === "string" ? args : args.url;
  if (result.error && result.error.status === 401 && !url.includes("/api/auth/login")) {
    api.dispatch(logout());
  }
  return result;
};

export const apiSlice = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithAuth,
  tagTypes: ["Users", "Roles", "Me", "Ledger", "MFS", "MFSProviders", "Charges"],
  endpoints: (builder) => ({
    login: builder.mutation<LoginResponse, { email: string; password: string }>({
      query: (body) => ({
        url: "/api/auth/login",
        method: "POST",
        body,
      }),
    }),
    getMe: builder.query<{ user: User; permissions: string[] }, void>({
      query: () => "/api/auth/me",
      providesTags: ["Me"],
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
    getPartnerAgents: builder.query<{ agents: User[] }, number>({
      query: (partnerId) => `/api/partners/${partnerId}/agents`,
      providesTags: ["Users"],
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
    approveTransaction: builder.mutation<TxnResult, number | { id: number; note?: string }>({
      query: (arg) => {
        const { id, note } = typeof arg === "number" ? { id: arg, note: undefined } : arg;
        return { url: `/api/transactions/${id}/approve`, method: "POST", body: { note } };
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
      { code: string; name: string; logo_url: string; is_active: boolean }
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
      { userId: number; provider: MFSProvider; account_type?: MFSType; number: string; label?: string }
    >({
      query: ({ userId, ...body }) => ({
        url: `/api/users/${userId}/mfs`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["MFS"],
    }),
    toggleMFS: builder.mutation<{ account: MFSAccount }, { id: number; is_active: boolean }>({
      query: ({ id, is_active }) => ({
        url: `/api/mfs/${id}`,
        method: "PATCH",
        body: { is_active },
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
  }),
});

export const {
  useLoginMutation,
  useGetMeQuery,
  useGetUsersQuery,
  useCreateUserMutation,
  useUpdateUserStatusMutation,
  useGetUserQuery,
  useUpdateUserMutation,
  useGetPartnerAgentsQuery,
  useAdjustBalanceMutation,
  useSetCreditLimitMutation,
  useGetTransactionsQuery,
  useGetUserTransactionsQuery,
  useGetMFSProvidersQuery,
  useUpsertMFSProviderMutation,
  useGetAllMFSQuery,
  useGetUserMFSQuery,
  useAddUserMFSMutation,
  useToggleMFSMutation,
  useDeleteMFSMutation,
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
  useReverseTransactionMutation,
  useImpersonateMutation,
  useGetRolesQuery,
  useCreateRoleMutation,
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
} = apiSlice;
