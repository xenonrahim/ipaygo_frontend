"use client";

import { useState } from "react";
import { useAppDispatch } from "@/store/hooks";
import { notify, pushToast } from "@/store/uiSlice";
import { useCreateUserMutation, useGetUsersQuery } from "@/store/apiSlice";
import type { User, UserRole } from "@/store/authSlice";
import { Drawer } from "@/components/ui/Drawer";
import { Button, Field, Input, Select } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icons";
import { cn, roleStyle } from "@/lib/cn";

const ASSIGNABLE: UserRole[] = ["merchant", "partner", "agent", "admin"];

export function CreateAccountDrawer({
  open,
  onClose,
  currentUser,
  defaultRole,
}: {
  open: boolean;
  onClose: () => void;
  currentUser: User;
  defaultRole?: UserRole;
}) {
  const dispatch = useAppDispatch();
  const isPartner = currentUser.role === "partner";

  const [createUser, { isLoading }] = useCreateUserMutation();
  const { data: partnersData } = useGetUsersQuery(
    { role: "partner" },
    { skip: currentUser.role !== "admin" }
  );
  const partners = partnersData?.users ?? [];

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("password123");
  const [role, setRole] = useState<UserRole>(isPartner ? "agent" : defaultRole ?? "partner");
  const [partnerId, setPartnerId] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Clear the form each time the drawer is opened. Done during render rather
  // than in an effect so the blank fields are painted in the same commit as
  // the opening animation, with no flash of the previous entry.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setName("");
      setEmail("");
      setPassword("password123");
      setRole(isPartner ? "agent" : defaultRole ?? "partner");
      setPartnerId("");
      setError(null);
    }
  }

  const needsPartner = !isPartner && role === "agent";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const finalRole: UserRole = isPartner ? "agent" : role;
    if (needsPartner && !partnerId) {
      setError("Select the partner this agent belongs to.");
      return;
    }

    try {
      const res = await createUser({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        role: finalRole,
        partner_id: isPartner
          ? currentUser.id
          : needsPartner
          ? Number(partnerId)
          : null,
      }).unwrap();

      dispatch(
        pushToast({
          tone: "success",
          title: "Account created",
          body: `${res.user.name} can now sign in as ${roleStyle(finalRole).label.toLowerCase()}.`,
        })
      );
      dispatch(
        notify({
          tone: "success",
          title: `New ${roleStyle(finalRole).label.toLowerCase()} account`,
          body: `${res.user.name} (${res.user.email}) was added to the directory.`,
        })
      );
      onClose();
    } catch (err: unknown) {
      const e = err as { data?: { error?: string }; status?: number | string };
      setError(
        e?.data?.error ??
          (e?.status === "FETCH_ERROR"
            ? "Cannot reach the gateway API."
            : "Could not create this account.")
      );
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={isPartner ? "Add an agent" : "Create account"}
      subtitle={
        isPartner
          ? "New agents are attached to your partner account automatically."
          : "The role you pick decides which permissions the account inherits."
      }
      footer={
        <div className="flex gap-2.5">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            className="flex-1"
            loading={isLoading}
            onClick={submit}
            type="submit"
          >
            {isPartner ? "Create agent" : "Create account"}
          </Button>
        </div>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name">
          <Input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jane Cooper"
          />
        </Field>

        <Field label="Email address">
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="jane@gateway.local"
          />
        </Field>

        <Field label="Temporary password" hint="Minimum 6 characters">
          <Input
            type="text"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>

        {!isPartner && (
          <Field label="Role">
            <div className="grid grid-cols-2 gap-2">
              {ASSIGNABLE.map((r) => {
                const s = roleStyle(r);
                const active = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-left transition-all duration-150",
                      active
                        ? "border-brand-300 bg-brand-50 shadow-ring"
                        : "border-line bg-white hover:border-slate-300 hover:bg-slate-50"
                    )}
                  >
                    <span className={cn("h-2 w-2 shrink-0 rounded-full", s.dot)} />
                    <span className="text-[13px] font-medium text-slate-800">
                      {s.label}
                    </span>
                    {active && (
                      <Icon.Check
                        width={14}
                        height={14}
                        className="ml-auto text-brand-600"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </Field>
        )}

        {needsPartner && (
          <Field
            label="Parent partner"
            hint={partners.length ? undefined : "No partners yet"}
          >
            <Select
              required
              value={partnerId}
              onChange={(e) => setPartnerId(e.target.value)}
            >
              <option value="">Select a partner…</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · #{p.id} · {p.agent_count} agent(s)
                </option>
              ))}
            </Select>
          </Field>
        )}

        {isPartner && (
          <div className="flex items-start gap-2.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2.5">
            <Icon.Info width={16} height={16} className="mt-px shrink-0 text-sky-600" />
            <p className="text-[12.5px] leading-5 text-sky-800">
              This agent will be linked to{" "}
              <span className="font-medium">{currentUser.name}</span> (#
              {currentUser.id}).
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5"
          >
            <Icon.Alert width={16} height={16} className="mt-px shrink-0 text-rose-500" />
            <p className="text-[12.5px] leading-5 text-rose-700">{error}</p>
          </div>
        )}

        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Drawer>
  );
}
