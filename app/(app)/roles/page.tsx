"use client";

import { useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import { useGetRolesQuery, useUpdateRolePermissionsMutation } from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  Skeleton,
  Switch,
} from "@/components/ui/primitives";
import { cn, describePermission, roleStyle } from "@/lib/cn";

const GROUP_ICON: Record<string, keyof typeof Icon> = {
  users: "Users",
  agents: "Hierarchy",
  roles: "Shield",
  merchants: "Store",
  transactions: "Receipt",
  dashboard: "Grid",
};

export default function RolesPage() {
  const dispatch = useAppDispatch();
  const { canManageRoles } = usePermissions();
  const { data, isLoading } = useGetRolesQuery();
  const [updatePermissions] = useUpdateRolePermissionsMutation();
  const [pending, setPending] = useState<string | null>(null);

  const roles = data?.roles ?? [];
  const permissions = data?.permissions ?? [];

  // Group permissions by their "resource" prefix for a readable matrix.
  const groups = permissions.reduce<Record<string, typeof permissions>>(
    (acc, p) => {
      const { group } = describePermission(p.name);
      (acc[group] ??= []).push(p);
      return acc;
    },
    {}
  );

  const toggle = async (
    roleName: string,
    current: string[],
    perm: string
  ) => {
    const key = `${roleName}:${perm}`;
    const granting = !current.includes(perm);
    const next = granting
      ? [...current, perm]
      : current.filter((p) => p !== perm);

    setPending(key);
    try {
      await updatePermissions({ role: roleName, permissions: next }).unwrap();
      dispatch(
        pushToast({
          tone: granting ? "success" : "warning",
          title: granting ? "Permission granted" : "Permission revoked",
          body: `${perm} · ${roleStyle(roleName).label}`,
        })
      );
      dispatch(
        notify({
          tone: granting ? "success" : "warning",
          title: `${roleStyle(roleName).label} role updated`,
          body: `${granting ? "Granted" : "Revoked"} ${perm}.`,
        })
      );
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(
        pushToast({
          tone: "danger",
          title: "Could not update role",
          body: e?.data?.error ?? "The gateway rejected this change.",
        })
      );
    } finally {
      setPending(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Roles & access"
        description="Toggle a permission to change what every account with that role can do. Changes apply on the next request."
      />

      {!canManageRoles && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <Icon.Info width={17} height={17} className="mt-px shrink-0 text-amber-600" />
          <p className="text-[13px] leading-5 text-amber-800">
            You have read-only access to this matrix. The{" "}
            <code className="font-mono text-[12px]">roles:manage</code> permission
            is required to change it.
          </p>
        </div>
      )}

      {/* ------------------------------------------- Role summary */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="p-5">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="mt-3 h-6 w-10" />
              </Card>
            ))
          : roles.map((r) => {
              const s = roleStyle(r.name);
              return (
                <Card key={r.name} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Badge className={s.badge} dot={s.dot}>
                        {s.label}
                      </Badge>
                      <p className="tnum mt-2.5 text-[24px] font-semibold leading-none tracking-[-0.02em] text-slate-900">
                        {r.permissions.length}
                        <span className="ml-1 text-[13px] font-normal text-slate-400">
                          / {permissions.length}
                        </span>
                      </p>
                      <p className="mt-1.5 line-clamp-2 text-[12px] leading-4 text-slate-500">
                        {r.description}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunken">
                    <div
                      className={cn("h-full rounded-full transition-all duration-700", s.avatar)}
                      style={{
                        width: `${
                          permissions.length
                            ? (r.permissions.length / permissions.length) * 100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </Card>
              );
            })}
      </div>

      {/* ------------------------------------------ Matrix */}
      <Card className="overflow-hidden">
        <CardHeader
          title="Permission matrix"
          subtitle={`${permissions.length} permissions across ${roles.length} roles`}
          action={
            canManageRoles ? (
              <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-600/15" dot="bg-emerald-500">
                Editable
              </Badge>
            ) : (
              <Badge className="bg-slate-100 text-slate-600 ring-slate-600/15">
                Read only
              </Badge>
            )
          }
        />

        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : permissions.length === 0 ? (
          <EmptyState
            icon={<Icon.Shield width={20} height={20} />}
            title="No permissions defined"
            body="Seed the permissions table to manage role access here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b border-line">
                  <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                    Permission
                  </th>
                  {roles.map((r) => {
                    const s = roleStyle(r.name);
                    return (
                      <th key={r.name} className="px-4 py-3 text-center">
                        <span className="inline-flex flex-col items-center gap-1">
                          <span className={cn("h-1.5 w-1.5 rounded-full", s.dot)} />
                          <span className="text-[11.5px] font-semibold text-slate-700">
                            {s.label}
                          </span>
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              {Object.entries(groups).map(([group, perms]) => {
                  const GIcon = Icon[GROUP_ICON[group] ?? "Key"];
                return (
                  <tbody key={group} className="divide-y divide-line-soft">
                      <tr className="bg-sunken/50">
                        <td
                          colSpan={roles.length + 1}
                          className="px-5 py-2"
                        >
                          <span className="inline-flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                            <GIcon width={14} height={14} className="text-slate-400" />
                            {group}
                          </span>
                        </td>
                      </tr>

                      {perms.map((perm) => (
                        <tr
                          key={perm.name}
                          className="transition-colors hover:bg-slate-50/70"
                        >
                          <td className="px-5 py-3">
                            <p className="font-mono text-[12.5px] text-slate-900">
                              {perm.name}
                            </p>
                            <p className="mt-0.5 text-[12px] text-slate-500">
                              {perm.description}
                            </p>
                          </td>

                          {roles.map((r) => {
                            const checked = r.permissions.includes(perm.name);
                            const key = `${r.name}:${perm.name}`;
                            return (
                              <td key={r.name} className="px-4 py-3">
                                <div className="flex justify-center">
                                  {pending === key ? (
                                    <span className="h-5 w-9 rounded-full bg-sunken">
                                      <span className="flex h-full items-center justify-center">
                                        <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-slate-300 border-t-brand-600" />
                                      </span>
                                    </span>
                                  ) : (
                                    <Switch
                                      checked={checked}
                                      disabled={!canManageRoles || pending !== null}
                                      label={`${perm.name} for ${r.name}`}
                                      onChange={() =>
                                        toggle(r.name, r.permissions, perm.name)
                                      }
                                    />
                                  )}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                  </tbody>
                );
              })}
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
