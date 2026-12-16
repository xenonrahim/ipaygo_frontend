"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import { startImpersonation, type User, type UserRole } from "@/store/authSlice";
import {
  useCreateRoleMutation,
  useCreateUserMutation,
  useGetRolesQuery,
  useGetUsersQuery,
  useImpersonateMutation,
  useUpdateUserStatusMutation,
} from "@/store/apiSlice";
const EditAccountDrawer = dynamic(() => import("../directory/EditAccountDrawer").then((m) => m.EditAccountDrawer), { ssr: false });
const DeleteAccountModal = dynamic(() => import("../directory/DeleteAccountModal").then((m) => m.DeleteAccountModal), { ssr: false });
const UserRatesModal = dynamic(() => import("@/components/ui/UserRatesModal").then((m) => m.UserRatesModal), { ssr: false });
import { Drawer } from "@/components/ui/Drawer";
import { Icon } from "@/components/ui/Icons";
import { Menu, type MenuItem } from "@/components/ui/Menu";
import { Pagination, usePagination } from "@/components/ui/Pagination";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Skeleton,
  StatCard,
} from "@/components/ui/primitives";
import { cn, formatDate, profilePath, roleStyle } from "@/lib/cn";

const BUSINESS_ROLES = new Set(["merchant", "partner", "agent"]);

export default function UsersPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, has, canReadUsers, canCreateUsers, canUpdateUsers, canDeleteUsers, canManageRoles } = usePermissions();
  const canManageBalance = has("balance:manage");
  const isAdmin = user?.role === "admin";

  const [roleFilter, setRoleFilter] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "disabled">("all");
  const [query, setQuery] = useState("");
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [createRoleOpen, setCreateRoleOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [ratesTarget, setRatesTarget] = useState<User | null>(null);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [impId, setImpId] = useState<number | null>(null);

  // Create staff user form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [staffRole, setStaffRole] = useState<UserRole>("accountant");
  const [userErr, setUserErr] = useState<string | null>(null);

  // Create custom role form state
  const [roleName, setRoleName] = useState("");
  const [roleDesc, setRoleDesc] = useState("");
  const [roleErr, setRoleErr] = useState<string | null>(null);

  const { data: usersData, isLoading } = useGetUsersQuery(
    { role: roleFilter || "staff" },
    { skip: !canReadUsers }
  );
  const { data: rolesData } = useGetRolesQuery(undefined, { skip: !canReadUsers });
  const [createUser, { isLoading: creatingUser }] = useCreateUserMutation();
  const [createRole, { isLoading: creatingRole }] = useCreateRoleMutation();
  const [updateStatus] = useUpdateUserStatusMutation();
  const [impersonate] = useImpersonateMutation();

  const staffRoles = useMemo(
    () => (rolesData?.roles ?? []).filter((r) => !BUSINESS_ROLES.has(r.name)),
    [rolesData]
  );

  const allStaff = useMemo(() => usersData?.users ?? [], [usersData]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allStaff.filter((u) => {
      if (status === "active" && !u.is_active) return false;
      if (status === "disabled" && u.is_active) return false;
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q) && !u.role.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allStaff, status, query]);

  const pg = usePagination(rows, 8);

  if (!user) return null;

  if (!canReadUsers) {
    return (
      <>
        <PageHeader title="Users" icon={<Icon.User width={20} height={20} />} />
        <Card>
          <EmptyState
            icon={<Icon.Shield width={20} height={20} />}
            title="No access"
            body="Your role does not have users:read."
          />
        </Card>
      </>
    );
  }

  const activeCount = allStaff.filter((u) => u.is_active).length;

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserErr(null);
    if (!name.trim() || !email.trim() || password.length < 6) {
      setUserErr("Name, valid email and password (min 6 chars) are required.");
      return;
    }
    try {
      await createUser({
        name: name.trim(),
        email: email.trim(),
        password,
        role: staffRole,
      }).unwrap();
      dispatch(pushToast({ tone: "success", title: "Staff user created", body: `${name.trim()} (${roleStyle(staffRole).label})` }));
      dispatch(notify({ tone: "success", title: `${name.trim()} added`, body: `Created as ${roleStyle(staffRole).label}.` }));
      setName("");
      setEmail("");
      setPassword("");
      setCreateUserOpen(false);
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      setUserErr(e?.data?.error ?? "Could not create user.");
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoleErr(null);
    const clean = roleName.trim().toLowerCase().replace(/\s+/g, "_");
    if (!clean) {
      setRoleErr("Role name is required.");
      return;
    }
    try {
      await createRole({ name: clean, description: roleDesc.trim(), permissions: ["dashboard:view"] }).unwrap();
      dispatch(pushToast({ tone: "success", title: "Role created", body: `${roleStyle(clean).label} is now available.` }));
      setStaffRole(clean);
      setRoleName("");
      setRoleDesc("");
      setCreateRoleOpen(false);
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      setRoleErr(e?.data?.error ?? "Could not create role.");
    }
  };

  const toggleStatus = async (target: User) => {
    const next = !target.is_active;
    setPendingId(target.id);
    try {
      await updateStatus({ id: target.id, is_active: next }).unwrap();
      dispatch(pushToast({ tone: next ? "success" : "warning", title: next ? "User enabled" : "User blocked", body: target.name }));
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Update failed", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setPendingId(null);
    }
  };

  const loginAs = async (target: User) => {
    setImpId(target.id);
    try {
      const session = await impersonate(target.id).unwrap();
      dispatch(startImpersonation(session));
      dispatch(pushToast({ tone: "info", title: `Signed in as ${target.name}` }));
      router.push("/overview");
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(pushToast({ tone: "danger", title: "Could not sign in", body: e?.data?.error ?? "Rejected." }));
    } finally {
      setImpId(null);
    }
  };

  const rowMenu = (u: User): (MenuItem | "divider")[] => {
    const items: (MenuItem | "divider")[] = [
      { label: "View profile", icon: <Icon.Eye width={15} height={15} />, onClick: () => router.push(profilePath(u)) },
      { label: "MFS & charge rates", icon: <Icon.Chart width={15} height={15} />, onClick: () => setRatesTarget(u) },
    ];
    if (canUpdateUsers) {
      items.push({ label: "Edit role & profile", icon: <Icon.Edit width={15} height={15} />, onClick: () => setEditTarget(u) });
    }
    if (isAdmin && u.is_active && u.id !== user.id) {
      items.push({ label: "Login as", icon: <Icon.Logout width={15} height={15} />, onClick: () => loginAs(u), disabled: impId === u.id });
    }
    if (canUpdateUsers && u.id !== user.id) {
      items.push("divider", {
        label: u.is_active ? "Block user" : "Unblock user",
        icon: <Icon.Power width={15} height={15} />,
        tone: u.is_active ? "danger" : "default",
        onClick: () => toggleStatus(u),
        disabled: pendingId === u.id,
      });
    }
    if (canDeleteUsers && u.id !== user.id) {
      if (!canUpdateUsers) items.push("divider");
      items.push({
        label: "Delete permanently",
        icon: <Icon.X width={15} height={15} />,
        tone: "danger",
        onClick: () => setDeleteTarget(u),
      });
    }
    return items;
  };

  return (
    <>
      <PageHeader
        title="Users & operators"
        description="Internal staff accounts who operate the software (Admins, Accountants, Managers and custom roles). Merchant, Partner and Agent accounts live in Directory."
        icon={<Icon.User width={20} height={20} />}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {canManageRoles && (
              <Button variant="secondary" icon={<Icon.Shield width={15} height={15} />} onClick={() => setCreateRoleOpen(true)}>
                New role
              </Button>
            )}
            {canCreateUsers && (
              <Button variant="primary" icon={<Icon.Plus width={16} height={16} />} onClick={() => setCreateUserOpen(true)}>
                Create user
              </Button>
            )}
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Total staff users"
          value={allStaff.length}
          icon={<Icon.User width={18} height={18} />}
          tone="violet"
          footnote={`${activeCount} active · ${allStaff.length - activeCount} blocked`}
        />
        <StatCard
          label="Staff roles"
          value={staffRoles.length}
          icon={<Icon.Shield width={18} height={18} />}
          tone="brand"
          footnote={staffRoles.map((r) => roleStyle(r.name).label).join(", ") || "Admin"}
        />
        <StatCard
          label="Gateway business roles"
          value="3 fixed"
          icon={<Icon.Hierarchy width={18} height={18} />}
          tone="emerald"
          footnote="Merchant · Partner · Agent (in Directory)"
        />
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-line-soft p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-sunken p-1">
            <button
              onClick={() => setRoleFilter("")}
              className={cn(
                "cursor-pointer rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-all",
                roleFilter === "" ? "bg-white text-slate-900 shadow-card" : "text-slate-500 hover:text-slate-800"
              )}
            >
              All staff
            </button>
            {staffRoles.map((r) => (
              <button
                key={r.name}
                onClick={() => setRoleFilter(r.name)}
                className={cn(
                  "cursor-pointer rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-all",
                  roleFilter === r.name ? "bg-white text-slate-900 shadow-card" : "text-slate-500 hover:text-slate-800"
                )}
              >
                {roleStyle(r.name).label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-1 sm:flex-wrap sm:items-center lg:justify-end">
            <Select value={status} onChange={(e) => setStatus(e.target.value as "all" | "active" | "disabled")} className="w-full sm:w-[140px]">
              <option value="all">All status</option>
              <option value="active">Active</option>
              <option value="disabled">Blocked</option>
            </Select>
            <div className="relative w-full sm:flex-1 lg:w-[220px] lg:flex-none">
              <Icon.Search width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search users…"
                className="h-9.5 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-brand-500 focus:shadow-ring focus:outline-none"
              />
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Icon.User width={20} height={20} />}
            title="No staff users found"
            body="Create an operator account (e.g. Accountant, Manager, Support) to give team members access to the console."
            action={
              canCreateUsers ? (
                <Button variant="primary" onClick={() => setCreateUserOpen(true)}>
                  Create user
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="h-scroll overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="px-5 py-2.5">User</th>
                  <th className="px-5 py-2.5">Role</th>
                  <th className="px-5 py-2.5">Status</th>
                  <th className="px-5 py-2.5">Joined</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {pg.slice.map((u) => {
                  const s = roleStyle(u.role);
                  return (
                    <tr key={u.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <button onClick={() => router.push(profilePath(u))} className="flex cursor-pointer items-center gap-3 text-left">
                          <Avatar name={u.name} size="sm" color={s.avatar} />
                          <div className="min-w-0">
                            <p className="truncate text-[13.5px] font-medium text-slate-900 hover:text-brand-700">
                              {u.name}
                              {u.id === user.id && (
                                <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-500">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="truncate text-[12px] text-slate-500">{u.email}</p>
                          </div>
                        </button>
                      </td>
                      <td className="px-5 py-3">
                        <Badge className={s.badge} dot={s.dot}>
                          {s.label}
                        </Badge>
                      </td>
                      <td className="px-5 py-3">
                        <Badge
                          className={
                            u.is_active
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                              : "bg-rose-50 text-rose-700 ring-rose-600/15"
                          }
                          dot={u.is_active ? "bg-emerald-500" : "bg-rose-500"}
                        >
                          {u.is_active ? "Active" : "Blocked"}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-[12.5px] text-slate-500">
                        {formatDate(u.created_at)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Menu items={rowMenu(u)} label={`Actions for ${u.name}`} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination {...pg} onChange={pg.setPage} unit="users" />
      </Card>

      {/* Create Staff User Drawer */}
      <Drawer
        open={createUserOpen}
        onClose={() => setCreateUserOpen(false)}
        title="Create staff user"
        subtitle="Add an internal software operator such as an Accountant, Manager, or Admin."
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <Field label="Full name" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Karim Accountant" />
          </Field>
          <Field label="Email" required>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="karim@gateway.local" />
          </Field>
          <Field label="Temporary password" hint="min 6 chars" required>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label="Operator role" required>
            <Select value={staffRole} onChange={(e) => setStaffRole(e.target.value)}>
              {staffRoles.map((r) => (
                <option key={r.name} value={r.name}>
                  {roleStyle(r.name).label}
                </option>
              ))}
            </Select>
          </Field>
          {userErr && <p className="text-[12.5px] font-medium text-rose-600">{userErr}</p>}
          <Button type="submit" variant="primary" loading={creatingUser} className="w-full">
            Create user
          </Button>
        </form>
      </Drawer>

      {/* Create Custom Staff Role Drawer */}
      <Drawer
        open={createRoleOpen}
        onClose={() => setCreateRoleOpen(false)}
        title="New staff role"
        subtitle="Create a custom software operator role. Configure its exact permissions in Roles & Access."
      >
        <form onSubmit={handleCreateRole} className="space-y-4">
          <Field label="Role name" hint="lowercase, e.g. manager" required>
            <Input value={roleName} onChange={(e) => setRoleName(e.target.value)} placeholder="manager" />
          </Field>
          <Field label="Description" hint="optional">
            <Input value={roleDesc} onChange={(e) => setRoleDesc(e.target.value)} placeholder="Operations manager" />
          </Field>
          {roleErr && <p className="text-[12.5px] font-medium text-rose-600">{roleErr}</p>}
          <Button type="submit" variant="primary" loading={creatingRole} className="w-full">
            Create role
          </Button>
        </form>
      </Drawer>

      {canUpdateUsers && (
        <EditAccountDrawer open={editTarget !== null} onClose={() => setEditTarget(null)} account={editTarget} currentUser={user} />
      )}
      <UserRatesModal target={ratesTarget} onClose={() => setRatesTarget(null)} canEdit={canManageBalance || canUpdateUsers} />
      {canDeleteUsers && (
        <DeleteAccountModal target={deleteTarget} onClose={() => setDeleteTarget(null)} />
      )}
    </>
  );
}
