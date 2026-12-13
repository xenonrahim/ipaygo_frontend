"use client";

import { useMemo, useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import {
  useCreateRoleMutation,
  useDeleteRoleMutation,
  useGetRolesQuery,
  useUpdateRoleMutation,
  useUpdateRolePermissionsMutation,
} from "@/store/apiSlice";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Drawer } from "@/components/ui/Drawer";
import { Icon } from "@/components/ui/Icons";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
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

const CORE_ROLES = new Set(["admin", "merchant", "partner", "agent"]);

type ViewMode = "inspector" | "matrix";
type RoleTypeFilter = "all" | "system" | "custom";

export default function RolesPage() {
  const dispatch = useAppDispatch();
  const { canManageRoles } = usePermissions();
  const { data, isLoading } = useGetRolesQuery();
  const [updatePermissions] = useUpdateRolePermissionsMutation();
  const [createRole, { isLoading: creating }] = useCreateRoleMutation();
  const [updateRole, { isLoading: updating }] = useUpdateRoleMutation();
  const [deleteRole, { isLoading: deleting }] = useDeleteRoleMutation();

  const [viewMode, setViewMode] = useState<ViewMode>("inspector");
  const [roleQuery, setRoleQuery] = useState("");
  const [roleType, setRoleType] = useState<RoleTypeFilter>("all");
  const [permQuery, setPermQuery] = useState("");
  const [selectedRoleName, setSelectedRoleName] = useState<string>("");
  const [pending, setPending] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [roleName, setRoleName] = useState("");
  const [roleDesc, setRoleDesc] = useState("");
  const [createErr, setCreateErr] = useState<string | null>(null);

  const [editTarget, setEditTarget] = useState<{ name: string; description: string } | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editErr, setEditErr] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const roles = useMemo(() => data?.roles ?? [], [data]);
  const permissions = useMemo(() => data?.permissions ?? [], [data]);

  const filteredRoles = useMemo(() => {
    const q = roleQuery.trim().toLowerCase();
    return roles.filter((r) => {
      const isCore = CORE_ROLES.has(r.name);
      if (roleType === "system" && !isCore) return false;
      if (roleType === "custom" && isCore) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        roleStyle(r.name).label.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      );
    });
  }, [roles, roleQuery, roleType]);

  const selectedRole = useMemo(() => {
    if (selectedRoleName) {
      const found = roles.find((r) => r.name === selectedRoleName);
      if (found) return found;
    }
    return filteredRoles[0] ?? roles[0] ?? null;
  }, [roles, filteredRoles, selectedRoleName]);

  const filteredPermissions = useMemo(() => {
    const q = permQuery.trim().toLowerCase();
    if (!q) return permissions;
    return permissions.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [permissions, permQuery]);

  // Group permissions by their "resource" prefix for a readable layout.
  const groups = useMemo(() => {
    return filteredPermissions.reduce<Record<string, typeof permissions>>(
      (acc, p) => {
        const { group } = describePermission(p.name);
        (acc[group] ??= []).push(p);
        return acc;
      },
      {}
    );
  }, [filteredPermissions]);

  const toggle = async (roleName: string, current: string[], perm: string) => {
    if (!canManageRoles) return;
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
          title: `${roleStyle(roleName).label}: ${perm}`,
          body: granting ? "Permission enabled." : "Permission revoked.",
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

  const setAllForRole = async (roleName: string, nextPerms: string[]) => {
    if (!canManageRoles) return;
    setPending(`${roleName}:*`);
    try {
      await updatePermissions({ role: roleName, permissions: nextPerms }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: `${roleStyle(roleName).label} updated`,
          body: nextPerms.length === 0 ? "All permissions revoked." : `Granted ${nextPerms.length} permissions.`,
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

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr(null);
    const clean = roleName.trim().toLowerCase().replace(/\s+/g, "_");
    if (!clean) {
      setCreateErr("Role name is required.");
      return;
    }
    try {
      await createRole({ name: clean, description: roleDesc.trim(), permissions: ["dashboard:view"] }).unwrap();
      dispatch(pushToast({ tone: "success", title: "Role created", body: `${roleStyle(clean).label} is ready.` }));
      setSelectedRoleName(clean);
      setRoleName("");
      setRoleDesc("");
      setCreateOpen(false);
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      setCreateErr(e?.data?.error ?? "Could not create role.");
    }
  };

  const openEdit = (r: { name: string; description: string }) => {
    setEditTarget(r);
    setEditName(r.name);
    setEditDesc(r.description);
    setEditErr(null);
  };

  const handleUpdateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditErr(null);
    const isCore = CORE_ROLES.has(editTarget.name);
    const cleanName = editName.trim().toLowerCase().replace(/\s+/g, "_");
    if (!isCore && !cleanName) {
      setEditErr("Role name is required.");
      return;
    }
    try {
      const nextName = isCore ? editTarget.name : cleanName;
      await updateRole({
        currentName: editTarget.name,
        ...(isCore ? {} : { name: cleanName }),
        description: editDesc.trim(),
      }).unwrap();
      if (selectedRoleName === editTarget.name) {
        setSelectedRoleName(nextName);
      }
      dispatch(pushToast({ tone: "success", title: "Role updated", body: `${roleStyle(nextName).label} saved.` }));
      setEditTarget(null);
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      setEditErr(e?.data?.error ?? "Could not update role.");
    }
  };

  const handleDeleteRole = async (name: string) => {
    try {
      await deleteRole(name).unwrap();
      if (selectedRoleName === name) setSelectedRoleName("");
      dispatch(pushToast({ tone: "info", title: "Role deleted", body: `${roleStyle(name).label} removed.` }));
      setDeleteTarget(null);
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Could not delete role", body: e?.data?.error ?? "Rejected." }));
    }
  };

  const systemCount = roles.filter((r) => CORE_ROLES.has(r.name)).length;
  const customCount = roles.length - systemCount;

  return (
    <>
      <PageHeader
        title="Roles & access"
        description="Manage roles and toggle permissions. Changes apply on the next request."
        icon={<Icon.Shield width={20} height={20} />}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-line bg-white p-1">
              <button
                type="button"
                onClick={() => setViewMode("inspector")}
                className={cn(
                  "cursor-pointer rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-all",
                  viewMode === "inspector"
                    ? "bg-brand-600 text-white shadow-card"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                Role inspector
              </button>
              <button
                type="button"
                onClick={() => setViewMode("matrix")}
                className={cn(
                  "cursor-pointer rounded-md px-2.5 py-1 text-[12.5px] font-medium transition-all",
                  viewMode === "matrix"
                    ? "bg-brand-600 text-white shadow-card"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                Full matrix
              </button>
            </div>
            {canManageRoles && (
              <Button variant="primary" icon={<Icon.Plus width={16} height={16} />} onClick={() => setCreateOpen(true)}>
                New role
              </Button>
            )}
          </div>
        }
      />

      {!canManageRoles && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <Icon.Info width={17} height={17} className="mt-px shrink-0 text-amber-600" />
          <p className="text-[13px] leading-5 text-amber-800">
            You have read-only access to roles and permissions. The{" "}
            <code className="font-mono text-[12px]">roles:manage</code> permission
            is required to change them.
          </p>
        </div>
      )}

      {viewMode === "inspector" ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* Left: Searchable Role Directory */}
          <Card className="flex flex-col overflow-hidden lg:sticky lg:top-20 lg:max-h-[calc(100vh-7rem)]">
            <div className="space-y-2.5 border-b border-line-soft p-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-slate-900">
                  All roles ({roles.length})
                </h2>
                <div className="flex items-center gap-1 rounded-md bg-sunken p-0.5 text-[11px] font-medium">
                  {(
                    [
                      { id: "all", label: `All (${roles.length})` },
                      { id: "system", label: `System (${systemCount})` },
                      { id: "custom", label: `Custom (${customCount})` },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setRoleType(t.id)}
                      className={cn(
                        "cursor-pointer rounded px-2 py-0.5 transition-all",
                        roleType === t.id
                          ? "bg-white text-slate-900 shadow-card"
                          : "text-slate-500 hover:text-slate-800"
                      )}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <Icon.Search
                  width={15}
                  height={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  autoComplete="off"
                  value={roleQuery}
                  onChange={(e) => setRoleQuery(e.target.value)}
                  placeholder="Search roles…"
                  aria-label="Search roles"
                  className="h-9 w-full rounded-lg border border-line bg-white pl-8.5 pr-3 text-[12.5px] text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 divide-y divide-line-soft overflow-y-auto p-1.5">
              {isLoading ? (
                <div className="space-y-2 p-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-14 w-full" />
                  ))}
                </div>
              ) : filteredRoles.length === 0 ? (
                <div className="px-3 py-8 text-center">
                  <p className="text-[12.5px] font-medium text-slate-600">No matching roles</p>
                  {roleQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setRoleQuery("");
                        setRoleType("all");
                      }}
                      className="mt-1.5 cursor-pointer text-[12px] font-medium text-brand-600 hover:underline"
                    >
                      Clear search
                    </button>
                  )}
                </div>
              ) : (
                filteredRoles.map((r) => {
                  const s = roleStyle(r.name);
                  const isCore = CORE_ROLES.has(r.name);
                  const active = selectedRole?.name === r.name;
                  const pct = permissions.length
                    ? (r.permissions.length / permissions.length) * 100
                    : 0;
                  return (
                    <button
                      key={r.name}
                      type="button"
                      onClick={() => setSelectedRoleName(r.name)}
                      className={cn(
                        "w-full cursor-pointer rounded-lg px-3 py-2.5 text-left transition-all",
                        active
                          ? "bg-brand-50/80 ring-1 ring-brand-200"
                          : "hover:bg-sunken/70"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge className={s.badge} dot={s.dot}>
                          {s.label}
                        </Badge>
                        <div className="flex items-center gap-1.5">
                          <span className="tnum text-[11.5px] font-semibold text-slate-700">
                            {r.permissions.length}/{permissions.length}
                          </span>
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[10px] font-medium",
                              isCore
                                ? "bg-slate-100 text-slate-500"
                                : "bg-brand-100/70 text-brand-700"
                            )}
                          >
                            {isCore ? "System" : "Custom"}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1.5 truncate text-[11.5px] text-slate-500">
                        {r.description || "No description"}
                      </p>
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={cn("h-full rounded-full transition-all duration-300", s.avatar)}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </Card>

          {/* Right: Selected Role Details & Permissions */}
          <Card className="overflow-hidden">
            {isLoading ? (
              <div className="space-y-3 p-5">
                <Skeleton className="h-14 w-full" />
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-11 w-full" />
                ))}
              </div>
            ) : !selectedRole ? (
              <EmptyState
                icon={<Icon.Shield width={20} height={20} />}
                title="Select a role"
                body="Choose a role from the list to inspect and edit its permissions."
              />
            ) : (
              <>
                <div className="border-b border-line-soft bg-white p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          className={roleStyle(selectedRole.name).badge}
                          dot={roleStyle(selectedRole.name).dot}
                        >
                          {roleStyle(selectedRole.name).label}
                        </Badge>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {CORE_ROLES.has(selectedRole.name) ? "System role" : "Custom role"}
                        </span>
                        <span className="font-mono text-[11.5px] text-slate-400">
                          {selectedRole.name}
                        </span>
                      </div>
                      <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
                        {selectedRole.description || "No description provided for this role."}
                      </p>
                    </div>

                    {canManageRoles && (
                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          icon={<Icon.Edit width={14} height={14} />}
                          onClick={() => openEdit(selectedRole)}
                        >
                          Edit role
                        </Button>
                        {!CORE_ROLES.has(selectedRole.name) && (
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            icon={<Icon.X width={14} height={14} />}
                            onClick={() => setDeleteTarget(selectedRole.name)}
                          >
                            Delete
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Permission filter + bulk actions */}
                  <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative w-full sm:w-[260px]">
                      <Icon.Search
                        width={15}
                        height={15}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        type="search"
                        autoComplete="off"
                        value={permQuery}
                        onChange={(e) => setPermQuery(e.target.value)}
                        placeholder="Filter permissions…"
                        aria-label="Filter permissions"
                        className="h-9 w-full rounded-lg border border-line bg-sunken/40 pl-8.5 pr-3 text-[12.5px] text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-brand-500 focus:bg-white focus:shadow-ring focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-2 text-[12px]">
                      <span className="tnum font-medium text-slate-500">
                        {selectedRole.permissions.length} of {permissions.length} enabled
                      </span>
                      {canManageRoles && (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={pending !== null || selectedRole.permissions.length === permissions.length}
                            onClick={() =>
                              setAllForRole(
                                selectedRole.name,
                                permissions.map((p) => p.name)
                              )
                            }
                          >
                            Grant all
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={pending !== null || selectedRole.permissions.length === 0}
                            onClick={() => setAllForRole(selectedRole.name, [])}
                          >
                            Revoke all
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {Object.keys(groups).length === 0 ? (
                  <EmptyState
                    icon={<Icon.Search width={20} height={20} />}
                    title="No matching permissions"
                    body="Try clearing the permission filter."
                    action={
                      permQuery ? (
                        <Button size="sm" onClick={() => setPermQuery("")}>
                          Clear filter
                        </Button>
                      ) : undefined
                    }
                  />
                ) : (
                  <div className="divide-y divide-line-soft">
                    {Object.entries(groups).map(([group, perms]) => {
                      const GIcon = Icon[GROUP_ICON[group] ?? "Key"];
                      return (
                        <div key={group}>
                          <div className="bg-sunken/50 px-5 py-2">
                            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                              <GIcon width={14} height={14} className="text-slate-400" />
                              {group}
                            </span>
                          </div>
                          <div className="divide-y divide-line-soft">
                            {perms.map((perm) => {
                              const checked = selectedRole.permissions.includes(perm.name);
                              const key = `${selectedRole.name}:${perm.name}`;
                              return (
                                <div
                                  key={perm.name}
                                  className="flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-slate-50/70"
                                >
                                  <div className="min-w-0">
                                    <p className="font-mono text-[12.5px] font-medium text-slate-900">
                                      {perm.name}
                                    </p>
                                    <p className="mt-0.5 text-[12px] text-slate-500">
                                      {perm.description}
                                    </p>
                                  </div>
                                  {pending === key || pending === `${selectedRole.name}:*` ? (
                                    <span className="flex h-5 w-9 shrink-0 items-center justify-center rounded-full bg-sunken">
                                      <span className="h-3 w-3 animate-spin rounded-full border-[1.5px] border-slate-300 border-t-brand-600" />
                                    </span>
                                  ) : (
                                    <Switch
                                      checked={checked}
                                      disabled={!canManageRoles || pending !== null}
                                      label={`${perm.name} for ${selectedRole.name}`}
                                      onChange={() =>
                                        toggle(selectedRole.name, selectedRole.permissions, perm.name)
                                      }
                                    />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </Card>
        </div>
      ) : (
        /* ------------------------------------------ Full Matrix View */
        <Card className="overflow-hidden">
          <CardHeader
            title="Permission matrix"
            subtitle={`${permissions.length} permissions across ${filteredRoles.length} ${filteredRoles.length === 1 ? "role" : "roles"}`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Icon.Search
                    width={14}
                    height={14}
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="search"
                    autoComplete="off"
                    value={roleQuery}
                    onChange={(e) => setRoleQuery(e.target.value)}
                    placeholder="Filter roles…"
                    aria-label="Filter roles"
                    className="h-8 w-[180px] rounded-lg border border-line bg-white pl-8 pr-2.5 text-[12px] text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none"
                  />
                </div>
                {canManageRoles ? (
                  <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-600/15" dot="bg-emerald-500">
                    Editable
                  </Badge>
                ) : (
                  <Badge className="bg-slate-100 text-slate-600 ring-slate-600/15">
                    Read only
                  </Badge>
                )}
              </div>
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
          ) : filteredRoles.length === 0 ? (
            <EmptyState
              icon={<Icon.Search width={20} height={20} />}
              title="No matching roles"
              body="Clear the role filter to see the permission matrix."
              action={
                <Button size="sm" onClick={() => setRoleQuery("")}>
                  Clear filter
                </Button>
              }
            />
          ) : (
            <div className="h-scroll overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse">
                <thead className="sticky top-0 z-20 bg-white">
                  <tr className="border-b border-line">
                    <th className="sticky left-0 z-30 min-w-[240px] border-r border-line-soft bg-white px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                      Permission
                    </th>
                    {filteredRoles.map((r) => {
                      const s = roleStyle(r.name);
                      return (
                        <th key={r.name} className="min-w-[105px] px-3 py-2.5 text-center">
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
                          colSpan={filteredRoles.length + 1}
                          className="sticky left-0 px-4 py-1.5"
                        >
                          <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                            <GIcon width={14} height={14} className="text-slate-400" />
                            {group}
                          </span>
                        </td>
                      </tr>

                      {perms.map((perm) => (
                        <tr
                          key={perm.name}
                          className="group transition-colors hover:bg-slate-50/70"
                        >
                          <td className="sticky left-0 z-10 border-r border-line-soft bg-white px-4 py-2.5 group-hover:bg-slate-50">
                            <p className="font-mono text-[12.5px] text-slate-900">
                              {perm.name}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-slate-500">
                              {perm.description}
                            </p>
                          </td>

                          {filteredRoles.map((r) => {
                            const checked = r.permissions.includes(perm.name);
                            const key = `${r.name}:${perm.name}`;
                            return (
                              <td key={r.name} className="px-3 py-2.5">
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
      )}

      {/* Create Role Drawer */}
      <Drawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New staff role"
        subtitle="Create a role for software operators (e.g. accountant, manager, support). Then toggle its permissions."
      >
        <form onSubmit={handleCreateRole} className="space-y-4">
          <Field label="Role name" hint="lowercase, e.g. accountant" required>
            <Input
              required
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              placeholder="accountant"
            />
          </Field>
          <Field label="Description" hint="optional">
            <Input
              value={roleDesc}
              onChange={(e) => setRoleDesc(e.target.value)}
              placeholder="Finance & reconciliation operator"
            />
          </Field>
          {createErr && (
            <p className="text-[12.5px] font-medium text-rose-600">{createErr}</p>
          )}
          <Button type="submit" variant="primary" loading={creating} className="w-full">
            Create role
          </Button>
        </form>
      </Drawer>

      {/* Edit Role Drawer */}
      <Drawer
        open={editTarget !== null}
        onClose={() => setEditTarget(null)}
        title={editTarget ? `Edit · ${roleStyle(editTarget.name).label}` : "Edit role"}
        subtitle={
          editTarget && CORE_ROLES.has(editTarget.name)
            ? "Core system roles keep their slug name, but you can update their description."
            : "Update this role's name or description."
        }
      >
        <form onSubmit={handleUpdateRole} className="space-y-4">
          <Field
            label="Role name"
            hint={editTarget && CORE_ROLES.has(editTarget.name) ? "core system role" : "lowercase, e.g. manager"}
            required={!(editTarget && CORE_ROLES.has(editTarget.name))}
          >
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              disabled={Boolean(editTarget && CORE_ROLES.has(editTarget.name))}
              required={!(editTarget && CORE_ROLES.has(editTarget.name))}
            />
          </Field>
          <Field label="Description" hint="optional">
            <Input
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              placeholder="Describe what this role can do"
            />
          </Field>
          {editErr && (
            <p className="text-[12.5px] font-medium text-rose-600">{editErr}</p>
          )}
          <div className="flex gap-2.5 pt-1">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={updating} className="flex-1">
              Save changes
            </Button>
          </div>
        </form>
      </Drawer>

      {/* Delete Role Modal */}
      <ConfirmModal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete role"
        description={
          deleteTarget
            ? `Delete the "${roleStyle(deleteTarget).label}" role? This is only allowed when no users are assigned to it.`
            : ""
        }
        confirmLabel="Delete role"
        tone="danger"
        loading={deleting}
        onConfirm={async () => {
          if (deleteTarget) await handleDeleteRole(deleteTarget);
        }}
      />
    </>
  );
}
