"use client";

import { useState } from "react";
import { usePermissions } from "@/store/hooks";
import { useGetPartnerAgentsQuery, useGetUsersQuery } from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Avatar,
  Badge,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  Skeleton,
} from "@/components/ui/primitives";
import { cn, formatDate, roleStyle } from "@/lib/cn";

export default function NetworkPage() {
  const { user } = usePermissions();
  const [picked, setPicked] = useState<number | null>(null);

  const { data: partnersData, isLoading } = useGetUsersQuery({ role: "partner" });
  const partners = partnersData?.users ?? [];

  // Derived, not stored: the first partner is selected until one is picked,
  // and a pick that no longer exists falls back to the first.
  const selected =
    picked !== null && partners.some((p) => p.id === picked)
      ? picked
      : partners[0]?.id ?? null;

  const { data: agentsData, isFetching: loadingAgents } = useGetPartnerAgentsQuery(
    selected ?? 0,
    { skip: !selected }
  );

  if (!user) return null;

  const agents = agentsData?.agents ?? [];
  const current = partners.find((p) => p.id === selected);
  const ps = roleStyle("partner");

  return (
    <>
      <PageHeader
        title="Partner network"
        description="Every partner and the agents operating beneath them."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* ------------------------------------------- Partner list */}
        <Card className="lg:col-span-4 xl:col-span-3">
          <CardHeader
            title="Partners"
            subtitle={`${partners.length} total`}
          />
          {isLoading ? (
            <div className="space-y-2.5 p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : partners.length === 0 ? (
            <EmptyState
              icon={<Icon.Hierarchy width={20} height={20} />}
              title="No partners yet"
              body="Create a partner account to start building the network."
            />
          ) : (
            <ul className="max-h-[560px] overflow-y-auto p-2">
              {partners.map((p) => {
                const active = selected === p.id;
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => setPicked(p.id)}
                      aria-current={active}
                      className={cn(
                        "mb-1 flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-150",
                        active
                          ? "bg-brand-50 ring-1 ring-brand-200"
                          : "hover:bg-slate-50"
                      )}
                    >
                      <Avatar name={p.name} size="sm" color={ps.avatar} />
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "truncate text-[13.5px] font-medium",
                            active ? "text-brand-900" : "text-slate-900"
                          )}
                        >
                          {p.name}
                        </p>
                        <p className="truncate text-[11.5px] text-slate-500">
                          {p.email}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "tnum shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-semibold",
                          active
                            ? "bg-brand-600 text-white"
                            : "bg-slate-100 text-slate-600"
                        )}
                      >
                        {p.agent_count}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* ------------------------------------------- Agent detail */}
        <div className="space-y-6 lg:col-span-8 xl:col-span-9">
          {current && (
            <Card className="p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3.5">
                  <Avatar name={current.name} size="lg" color={ps.avatar} />
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-slate-900">
                        {current.name}
                      </h2>
                      <Badge className={ps.badge} dot={ps.dot}>
                        Partner #{current.id}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[13px] text-slate-500">
                      {current.email} · joined {formatDate(current.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex gap-6 sm:gap-8">
                  {[
                    { label: "Agents", value: current.agent_count },
                    {
                      label: "Active",
                      value: agents.filter((a) => a.is_active).length,
                    },
                    {
                      label: "Disabled",
                      value: agents.filter((a) => !a.is_active).length,
                    },
                  ].map((m) => (
                    <div key={m.label}>
                      <p className="tnum text-[22px] font-semibold leading-none tracking-[-0.02em] text-slate-900">
                        {m.value}
                      </p>
                      <p className="mt-1 text-[11.5px] font-medium text-slate-500">
                        {m.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          )}

          <Card>
            <CardHeader
              title="Agents"
              subtitle={
                current
                  ? `Accounts reporting to ${current.name}`
                  : "Select a partner to inspect its agents"
              }
            />
            {!selected ? (
              <EmptyState
                icon={<Icon.Hierarchy width={20} height={20} />}
                title="No partner selected"
                body="Pick a partner on the left to see who reports to them."
              />
            ) : loadingAgents ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : agents.length === 0 ? (
              <EmptyState
                icon={<Icon.Users width={20} height={20} />}
                title="No agents yet"
                body={`${current?.name ?? "This partner"} has not onboarded any agents.`}
              />
            ) : (
              <ul className="divide-y divide-line-soft">
                {agents.map((a) => {
                  const s = roleStyle("agent");
                  return (
                    <li
                      key={a.id}
                      className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70"
                    >
                      <Avatar name={a.name} size="sm" color={s.avatar} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium text-slate-900">
                          {a.name}
                        </p>
                        <p className="truncate text-[12px] text-slate-500">{a.email}</p>
                      </div>
                      <span className="hidden text-[12px] text-slate-400 sm:block">
                        {formatDate(a.created_at)}
                      </span>
                      <Badge
                        className={
                          a.is_active
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                            : "bg-rose-50 text-rose-700 ring-rose-600/15"
                        }
                        dot={a.is_active ? "bg-emerald-500" : "bg-rose-500"}
                      >
                        {a.is_active ? "Active" : "Disabled"}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
