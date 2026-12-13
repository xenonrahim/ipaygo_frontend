import { useDispatch, useSelector, type TypedUseSelectorHook } from "react-redux";
import type { AppDispatch, RootState } from "./store";

export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

/** Permission helpers derived from the live session. */
export function usePermissions() {
  const permissions = useAppSelector((s) => s.auth.permissions);
  const user = useAppSelector((s) => s.auth.user);

  const has = (...names: string[]) => names.some((n) => permissions.includes(n));

  return {
    user,
    permissions,
    has,
    canReadUsers: has("users:read", "agents:read"),
    canCreateUsers: has("users:create", "agents:manage"),
    canUpdateUsers: has("users:update", "agents:manage"),
    canDeleteUsers: has("users:delete"),
    canReadRoles: has("roles:read"),
    canManageRoles: has("roles:manage"),
    canViewDashboard: has("dashboard:view"),
    canReadMerchants: has("merchants:read"),
    canReadTransactions: has("transactions:read"),
  };
}
