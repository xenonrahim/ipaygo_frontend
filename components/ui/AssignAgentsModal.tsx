"use client";

import { useEffect, useMemo, useState } from "react";
import { useAppDispatch } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useGetAllMFSQuery,
  useGetMerchantAgentsQuery,
  useGetUsersQuery,
  useSetMerchantAgentsMutation,
} from "@/store/apiSlice";
import type { User } from "@/store/authSlice";
import { Modal } from "@/components/ui/Modal";
import { Avatar, Button, Skeleton } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icons";
import { cn, roleStyle } from "@/lib/cn";

type RoleTab = "all" | "agent" | "partner";

export function AssignAgentsModal({
  merchant,
  onClose,
}: {
  merchant: User | null;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const open = merchant !== null;

  const { data: usersData, isLoading: loadingUsers } = useGetUsersQuery(
    { role: "gateway" },
    { skip: !open }
  );
  const { data: mfsData } = useGetAllMFSQuery(undefined, { skip: !open });
  const { data: assignedData, isFetching: loadingAssigned } =
    useGetMerchantAgentsQuery(merchant?.id ?? 0, { skip: !open });
  const [setMerchantAgents, { isLoading: saving }] =
    useSetMerchantAgentsMutation();

  const [selected, setSelected] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<RoleTab>("all");

  useEffect(() => {
    if (open && assignedData) {
      setSelected(assignedData.agent_ids ?? []);
    }
  }, [open, assignedData]);

  useEffect(() => {
    if (!open) {
      setSearch("");
      setTab("all");
    }
  }, [open]);

  const candidates = useMemo(() => {
    const all = usersData?.users ?? [];
    return all
      .filter((u) => u.role === "agent" || u.role === "partner")
      .sort((a, b) => {
        if (a.role !== b.role) return a.role === "partner" ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [usersData]);

  const mfsByOwner = useMemo(() => {
    const map: Record<number, { bkash: number; nagad: number; rocket: number; total: number }> = {};
    for (const acc of mfsData?.accounts ?? []) {
      if (!acc.is_active) continue;
      if (acc.status && acc.status !== "approved") continue;
      const entry = (map[acc.user_id] ??= { bkash: 0, nagad: 0, rocket: 0, total: 0 });
      if (acc.provider === "bkash") entry.bkash += 1;
      else if (acc.provider === "nagad") entry.nagad += 1;
      else if (acc.provider === "rocket") entry.rocket += 1;
      entry.total += 1;
    }
    return map;
  }, [mfsData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((u) => {
      if (tab !== "all" && u.role !== tab) return false;
      if (
        q &&
        !u.name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [candidates, tab, search]);

  const toggle = (id: number) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    if (!merchant) return;
    try {
      await setMerchantAgents({
        merchantId: merchant.id,
        agent_ids: selected,
      }).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "Assignments updated",
          body:
            selected.length === 0
              ? `${merchant.name} will now see all active MFS methods.`
              : `${selected.length} agent/partner account(s) assigned to ${merchant.name}.`,
        })
      );
      onClose();
    } catch (err: unknown) {
      const e = err as { data?: { error?: string } };
      dispatch(
        pushToast({
          tone: "danger",
          title: "Could not save assignments",
          body: e?.data?.error ?? "Request failed.",
        })
      );
    }
  };

  const isLoading = loadingUsers || loadingAssigned;
  const selectedPartners = candidates.filter(
    (u) => u.role === "partner" && selected.includes(u.id)
  ).length;
  const selectedAgents = candidates.filter(
    (u) => u.role === "agent" && selected.includes(u.id)
  ).length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-2xl"
      title={merchant ? `Assign Agents & Partners · ${merchant.name}` : "Assign Agents"}
      subtitle="Only the selected agents/partners' active bKash, Nagad & Rocket numbers will be used for this merchant's deposits, checkout, and withdrawals."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-[12px] text-slate-500">
            {selected.length === 0 ? (
              <span>No selection — all active methods will be shown.</span>
            ) : (
              <span className="font-medium text-slate-700">
                {selected.length} selected ({selectedPartners} partner, {selectedAgents} agent)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {selected.length > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSelected([])}
                disabled={saving}
              >
                Clear all
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={saving}
              disabled={isLoading}
              onClick={handleSave}
            >
              Save assignment
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-brand-200 bg-brand-50/60 px-3.5 py-2.5 text-[12px] leading-5 text-brand-900">
          Assigning a <strong>partner</strong> includes that partner&apos;s own MFS numbers and all agents under them. If none of the assigned accounts have an online SIM, no fallback to other agents will occur.
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1 rounded-lg bg-sunken p-1">
            {(
              [
                { value: "all", label: "All" },
                { value: "partner", label: "Partners" },
                { value: "agent", label: "Agents" },
              ] as { value: RoleTab; label: string }[]
            ).map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTab(t.value)}
                className={cn(
                  "cursor-pointer rounded-md px-3 py-1.5 text-[12px] font-medium transition-all",
                  tab === t.value
                    ? "bg-white text-slate-900 shadow-card"
                    : "text-slate-500 hover:text-slate-800"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 sm:max-w-[260px]">
            <Icon.Search
              width={15}
              height={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search agent or partner…"
              className="h-9 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[12.5px] text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:shadow-ring focus:outline-none"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-white px-4 py-8 text-center text-[13px] text-slate-500">
            No matching agents or partners found.
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((u) => {
              const checked = selected.includes(u.id);
              const rs = roleStyle(u.role);
              const mfs = mfsByOwner[u.id] ?? { bkash: 0, nagad: 0, rocket: 0, total: 0 };
              return (
                <label
                  key={u.id}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-all",
                    checked
                      ? "border-brand-400 bg-brand-50/50 shadow-sm"
                      : "border-line bg-white hover:border-slate-300 hover:bg-slate-50/60"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(u.id)}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  <Avatar name={u.name} size="sm" color={rs.avatar} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[13px] font-medium text-slate-900">
                        {u.name}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10.5px] font-semibold capitalize",
                          u.role === "partner"
                            ? "bg-indigo-100 text-indigo-700"
                            : "bg-sky-100 text-sky-700"
                        )}
                      >
                        {u.role}
                      </span>
                      {!u.is_active && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10.5px] font-semibold text-rose-700">
                          Blocked
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11.5px] text-slate-500">
                      {u.email}
                      {u.role === "agent" && u.partner_name
                        ? ` · Partner: ${u.partner_name}`
                        : ""}
                      {u.role === "partner"
                        ? ` · ${u.agent_count} agent(s)`
                        : ""}
                    </p>
                  </div>
                  <div className="hidden shrink-0 items-center gap-1 sm:flex">
                    {mfs.total === 0 ? (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-400">
                        No active SIM
                      </span>
                    ) : (
                      <>
                        {mfs.bkash > 0 && (
                          <span className="rounded-md bg-pink-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-pink-700">
                            bKash {mfs.bkash}
                          </span>
                        )}
                        {mfs.nagad > 0 && (
                          <span className="rounded-md bg-orange-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-orange-700">
                            Nagad {mfs.nagad}
                          </span>
                        )}
                        {mfs.rocket > 0 && (
                          <span className="rounded-md bg-purple-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-purple-700">
                            Rocket {mfs.rocket}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
