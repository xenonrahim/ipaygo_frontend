import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import type { RootState } from "./store";
import type { User, UserRole } from "./authSlice";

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

export type TxnKind = "deposit" | "withdrawal" | "adjustment" | "reversal";
export type TxnStatus = "pending" | "completed" | "failed" | "reversed";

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
  balance_after: number;
  held_after: number;
  note: string;
  reversal_of?: number | null;
  requested_by?: number | null;
  requested_by_name?: string | null;
  created_by?: number | null;
  created_by_name?: string | null;
  reviewed_by?: number | null;
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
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
  note?: string;
}

export interface TxnFilter {
  limit?: number;
  status?: TxnStatus | "";
  kind?: TxnKind | "";
  user_id?: number;
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  partner_id?: number | null;
}

const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8081";

export const apiSlice = createApi({
  reducerPath: "api",
  baseQuery: fetchBaseQuery({
    baseUrl,
    prepareHeaders: (headers, { getState }) => {
      const token = (getState() as RootState).auth.token;
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      return headers;
    },
  }),
  tagTypes: ["Users", "Roles", "Me", "Ledger"],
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
    getTransactions: builder.query<{ transactions: BalanceTransaction[] }, TxnFilter | void>({
      query: (params) => {
        const search = new URLSearchParams();
        if (params?.limit) search.set("limit", String(params.limit));
        if (params?.status) search.set("status", params.status);
        if (params?.kind) search.set("kind", params.kind);
        if (params?.user_id) search.set("user_id", String(params.user_id));
        const qs = search.toString();
        return `/api/transactions${qs ? `?${qs}` : ""}`;
      },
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
    approveTransaction: builder.mutation<TxnResult, number>({
      query: (id) => ({ url: `/api/transactions/${id}/approve`, method: "POST" }),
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
    getUserTransactions: builder.query<{ transactions: BalanceTransaction[] }, number>({
      query: (id) => `/api/users/${id}/transactions`,
      providesTags: ["Ledger"],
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
  useRequestDepositMutation,
  useRequestWithdrawalMutation,
  useApproveTransactionMutation,
  useRejectTransactionMutation,
  useReverseTransactionMutation,
  useImpersonateMutation,
  useGetRolesQuery,
  useUpdateRolePermissionsMutation,
} = apiSlice;
