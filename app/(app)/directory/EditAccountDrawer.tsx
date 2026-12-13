"use client";

import { useState } from "react";
import { useAppDispatch } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import { useGetRolesQuery, useGetUsersQuery, useUpdateUserMutation } from "@/store/apiSlice";
import type { User, UserRole } from "@/store/authSlice";
import { Drawer } from "@/components/ui/Drawer";
import { Button, Field, Input, Select, Switch } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icons";
import { cn, roleStyle } from "@/lib/cn";

const ASSIGNABLE: UserRole[] = ["merchant", "partner", "agent", "admin"];

export function EditAccountDrawer({
  open,
  onClose,
  account,
  currentUser,
}: {
  open: boolean;
  onClose: () => void;
  account: User | null;
  currentUser: User;
}) {
  const dispatch = useAppDispatch();
  const isAdmin = currentUser.role === "admin";

  const [update, { isLoading }] = useUpdateUserMutation();
  const { data: partnersData } = useGetUsersQuery({ role: "partner" }, { skip: !isAdmin });
  const { data: rolesData } = useGetRolesQuery(undefined, { skip: !isAdmin });
  const partners = partnersData?.users ?? [];
  const assignableRoles: UserRole[] = rolesData?.roles?.length
    ? rolesData.roles.map((r) => r.name)
    : ASSIGNABLE;

  const [name, setName] = useState("");
  const [role, setRole] = useState<UserRole>("merchant");
  const [partnerId, setPartnerId] = useState("");
  const [active, setActive] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open && account) {
      setName(account.name);
      setRole(account.role);
      setPartnerId(account.partner_id ? String(account.partner_id) : "");
      setActive(account.is_active);
      setError(null);
    }
  }
  if (!account) return null;

  const isSelf = account.id === currentUser.id;
  const needsPartner = role === "agent";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Name cannot be empty.");
      return;
    }
    if (isAdmin && needsPartner && !partnerId) {
      setError("Select the partner this agent belongs to.");
      return;
    }
    try {
      await update({
        id: account.id,
        name: name.trim(),
        ...(isAdmin ? { role, partner_id: needsPartner ? Number(partnerId) : null } : {}),
        ...(isSelf ? {} : { is_active: active }),
      }).unwrap();
      dispatch(pushToast({ tone: "success", title: "Account updated", body: `${name.trim()} saved.` }));
      dispatch(notify({ tone: "success", title: `${name.trim()} updated`, body: "Profile changes were saved." }));
      onClose();
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      setError(e?.data?.error ?? "Could not save changes.");
    }
  };

  return (
    <Drawer open={open} onClose={onClose} title={`Edit · ${account.name}`} subtitle="Update profile, role assignment and sign-in access.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Account name" />
        </Field>

        <Field label="Email" hint="read-only">
          <Input value={account.email} disabled />
        </Field>

        {isAdmin && (
          <Field label="Role" required>
            <div className="grid grid-cols-2 gap-2">
              {assignableRoles.map((r) => {
                const s = roleStyle(r);
                const activeRole = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-medium transition-all",
                      activeRole ? "border-brand-400 bg-brand-50 text-brand-700 shadow-ring" : "border-line bg-white text-slate-600 hover:bg-slate-50"
                    )}
                  >
                    <span className={cn("h-2 w-2 rounded-full", s.dot)} />
                    {s.label}
                  </button>
                );
              })}
            </div>
          </Field>
        )}

        {isAdmin && needsPartner && (
          <Field label="Parent partner" hint={partners.length ? undefined : "No partners yet"} required>
            <Select value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
              <option value="">Select a partner…</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.agent_count} agent(s)
                </option>
              ))}
            </Select>
          </Field>
        )}

        {!isSelf && (
          <div className="flex items-center justify-between rounded-xl border border-line p-3.5">
            <div>
              <p className="text-[13px] font-medium text-slate-900">Sign-in access</p>
              <p className="text-[12px] text-slate-500">{active ? "Active — can sign in." : "Blocked — cannot sign in."}</p>
            </div>
            <Switch checked={active} onChange={() => setActive((v) => !v)} label="Toggle access" />
          </div>
        )}

        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5">
            <Icon.Alert width={16} height={16} className="mt-px shrink-0 text-rose-500" />
            <p className="text-[12.5px] leading-5 text-rose-700">{error}</p>
          </div>
        )}

        <Button type="submit" variant="primary" loading={isLoading} className="w-full">
          Save changes
        </Button>
      </form>
    </Drawer>
  );
}
