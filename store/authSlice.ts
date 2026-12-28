import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export type UserRole = "admin" | "merchant" | "partner" | "agent" | (string & {});
export type KYCStatus = "verified" | "pending" | "rejected";

export interface User {
  id: number;
  uuid?: string;
  public_id?: string;
  name: string;
  email: string;
  role: UserRole;
  partner_id?: number | null;
  partner_name?: string | null;
  agent_count: number;
  assigned_agent_count?: number;
  balance: number;
  sandbox_balance?: number;
  held: number;
  credit_limit: number;
  total_deposit?: number;
  total_withdraw?: number;
  deposit_charge_pct?: number;
  withdraw_charge_pct?: number;
  deposit_commission_pct?: number;
  withdraw_commission_pct?: number;
  is_active: boolean;
  kyc_status?: KYCStatus;
  kyc_phone?: string;
  kyc_nid?: string;
  kyc_business?: string;
  kyc_photo?: string;
  kyc_document?: string;
  kyc_note?: string;
  kyc_submitted_at?: string;
  kyc_verified_at?: string;
  avatar_url?: string;
  redirect_url?: string;
  success_url?: string;
  upstream_member_id?: string;
  upstream_username?: string;
  upstream_public_key?: string;
  upstream_sync_error?: string;
  created_at: string;
  updated_at: string;
}

export interface Session {
  token: string;
  user: User;
  permissions: string[];
}

interface AuthState {
  token: string | null;
  user: User | null;
  permissions: string[];
  /** When an admin is signed in as another user, their real session is kept here. */
  impersonator: Session | null;
  hydrated: boolean;
}

const initialState: AuthState = {
  token: null,
  user: null,
  permissions: [],
  impersonator: null,
  hydrated: false,
};

const STORAGE_KEY = "new_gateway_auth";

export function getTokenExpiryMs(token: string | null | undefined): number | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string | null | undefined, nowMs = Date.now()): boolean {
  const expMs = getTokenExpiryMs(token);
  return expMs !== null && expMs <= nowMs;
}

function persist(state: AuthState) {
  if (typeof window === "undefined") return;
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      token: state.token,
      user: state.user,
      permissions: state.permissions,
      impersonator: state.impersonator,
    })
  );
}

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials: (state, action: PayloadAction<Session>) => {
      state.token = action.payload.token;
      state.user = action.payload.user;
      state.permissions = action.payload.permissions;
      state.impersonator = null;
      state.hydrated = true;
      persist(state);
    },

    syncSession: (state, action: PayloadAction<{ user: User; permissions: string[] }>) => {
      if (!state.token) return;
      state.user = action.payload.user;
      state.permissions = action.payload.permissions;
      persist(state);
    },

    updateToken: (state, action: PayloadAction<string>) => {
      if (!state.token) return;
      state.token = action.payload;
      persist(state);
    },

    /** Admin steps into another user's session, keeping their own to return to. */
    startImpersonation: (state, action: PayloadAction<Session>) => {
      if (!state.impersonator && state.token && state.user) {
        state.impersonator = {
          token: state.token,
          user: state.user,
          permissions: state.permissions,
        };
      }
      state.token = action.payload.token;
      state.user = action.payload.user;
      state.permissions = action.payload.permissions;
      persist(state);
    },

    /** Return to the admin's own session. */
    stopImpersonation: (state) => {
      if (state.impersonator) {
        if (isTokenExpired(state.impersonator.token)) {
          state.token = null;
          state.user = null;
          state.permissions = [];
          state.impersonator = null;
          if (typeof window !== "undefined") {
            localStorage.removeItem(STORAGE_KEY);
          }
          return;
        }
        state.token = state.impersonator.token;
        state.user = state.impersonator.user;
        state.permissions = state.impersonator.permissions;
        state.impersonator = null;
        persist(state);
      }
    },

    hydrateAuth: (state) => {
      if (typeof window !== "undefined") {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            if (!parsed.token || isTokenExpired(parsed.token)) {
              localStorage.removeItem(STORAGE_KEY);
              state.token = null;
              state.user = null;
              state.permissions = [];
              state.impersonator = null;
            } else {
              state.token = parsed.token;
              state.user = parsed.user ?? null;
              state.permissions = Array.isArray(parsed.permissions) ? parsed.permissions : [];
              state.impersonator =
                parsed.impersonator && !isTokenExpired(parsed.impersonator.token)
                  ? parsed.impersonator
                  : null;
            }
          } catch {
            localStorage.removeItem(STORAGE_KEY);
            state.token = null;
            state.user = null;
            state.permissions = [];
            state.impersonator = null;
          }
        } else {
          state.token = null;
          state.user = null;
          state.permissions = [];
          state.impersonator = null;
        }
      }
      state.hydrated = true;
    },

    logout: (state) => {
      state.token = null;
      state.user = null;
      state.permissions = [];
      state.impersonator = null;
      state.hydrated = true;
      if (typeof window !== "undefined") {
        localStorage.removeItem(STORAGE_KEY);
      }
    },
  },
});

export const {
  setCredentials,
  syncSession,
  updateToken,
  startImpersonation,
  stopImpersonation,
  hydrateAuth,
  logout,
} = authSlice.actions;
export default authSlice.reducer;
