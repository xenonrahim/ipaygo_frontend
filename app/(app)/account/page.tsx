"use client";

import { useAppDispatch, useAppSelector, usePermissions } from "@/store/hooks";
import { logout } from "@/store/authSlice";
import { clearNotices } from "@/store/uiSlice";
import { useGetMeQuery } from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  PageHeader,
} from "@/components/ui/primitives";
import { MfsAccountsCard } from "@/components/ui/MfsAccountsCard";
import { cn, describePermission, formatDate, roleStyle } from "@/lib/cn";

export default function AccountPage() {
  const dispatch = useAppDispatch();
  const { user, permissions } = usePermissions();
  const noticeCount = useAppSelector((s) => s.ui.notices.length);

  // Re-validates the session against the API and refreshes permissions.
  const { isFetching, refetch } = useGetMeQuery();

  if (!user) return null;
  const rs = roleStyle(user.role);

  const grouped = permissions.reduce<Record<string, string[]>>((acc, p) => {
    const { group } = describePermission(p);
    (acc[group] ??= []).push(p);
    return acc;
  }, {});

  return (
    <>
      <PageHeader
        title="Account"
        description="Your profile, session and the access this role carries."
        icon={<Icon.User width={20} height={20} />}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader
              title="Profile"
              subtitle="Read from the gateway on every sign-in"
              action={
                <Button
                  size="sm"
                  loading={isFetching}
                  onClick={() => refetch()}
                  icon={<Icon.Spark width={14} height={14} />}
                >
                  Refresh
                </Button>
              }
            />
            <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
              <Avatar name={user.name} size="lg" color={rs.avatar} className="h-16 w-16 text-[19px]" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-slate-900">
                    {user.name}
                  </h2>
                  <Badge className={rs.badge} dot={rs.dot}>
                    {rs.label}
                  </Badge>
                </div>
                <p className="mt-1 text-[13.5px] text-slate-500">{user.email}</p>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-px border-t border-line-soft bg-line-soft sm:grid-cols-2">
              {[
                ["Account ID", `#${user.id}`],
                ["Role", rs.label],
                [
                  "Status",
                  user.is_active ? "Active" : "Disabled",
                ],
                ["Member since", formatDate(user.created_at)],
                ...(user.partner_name
                  ? [["Parent partner", user.partner_name] as [string, string]]
                  : []),
                ...(user.role === "partner"
                  ? [
                      [
                        "Agents managed",
                        `${user.agent_count}`,
                      ] as [string, string],
                    ]
                  : []),
              ].map(([k, v]) => (
                <div key={k} className="bg-white px-5 py-3.5">
                  <dt className="text-[12px] font-medium text-slate-500">{k}</dt>
                  <dd
                    className={cn(
                      "mt-0.5 text-[13.5px] font-medium",
                      k === "Status" && !user.is_active
                        ? "text-rose-600"
                        : "text-slate-900"
                    )}
                  >
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>

          {(user.role === "agent" || user.role === "partner") && (
            <MfsAccountsCard
              userId={user.id}
              canManage={true}
              title="My MFS cash points"
              subtitle="Your bKash, Nagad & Rocket numbers for receiving deposits and sending payouts."
            />
          )}

          <Card>
            <CardHeader
              title="Effective permissions"
              subtitle={`${permissions.length} granted through the ${rs.label.toLowerCase()} role`}
            />
            {permissions.length === 0 ? (
              <p className="px-5 py-6 text-[13px] text-slate-500">
                No permissions are attached to your role.
              </p>
            ) : (
              <div className="divide-y divide-line-soft">
                {Object.entries(grouped).map(([group, perms]) => (
                  <div key={group} className="px-5 py-4">
                    <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                      {group}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {perms.map((p) => (
                        <span
                          key={p}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-sunken/60 px-2.5 py-1.5 font-mono text-[12px] text-slate-700"
                        >
                          <Icon.Check width={13} height={13} className="text-emerald-600" />
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* ------------------------------------------------ Side rail */}
        <div className="space-y-6">
          <Card>
            <CardHeader title="Session" />
            <div className="space-y-3 p-5">
              <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                <Icon.Key width={16} height={16} className="shrink-0 text-emerald-600" />
                <p className="text-[12.5px] text-emerald-800">
                  Signed in with a JWT bearer token.
                </p>
              </div>
              <p className="text-[12.5px] leading-5 text-slate-500">
                The token is checked against your account status on every request —
                disabling the account ends access immediately.
              </p>
              <Button
                variant="danger"
                className="w-full"
                icon={<Icon.Logout width={16} height={16} />}
                onClick={() => dispatch(logout())}
              >
                Sign out of this device
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader title="Notifications" subtitle={`${noticeCount} stored locally`} />
            <div className="space-y-3 p-5">
              <p className="text-[12.5px] leading-5 text-slate-500">
                Account and permission changes you make are recorded in the bell
                menu and kept in this browser.
              </p>
              <Button
                className="w-full"
                disabled={noticeCount === 0}
                onClick={() => dispatch(clearNotices())}
              >
                Clear notification history
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader title="Gateway" />
            <dl className="divide-y divide-line-soft text-[13px]">
              {[
                ["API", process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8081"],
                ["Stack", "Go · Gin · PostgreSQL"],
                ["Client", "Next.js · Redux Toolkit Query"],
              ].map(([k, v]) => (
                <div key={k} className="px-5 py-3">
                  <dt className="text-[12px] text-slate-500">{k}</dt>
                  <dd className="mt-0.5 truncate font-mono text-[12px] text-slate-800">
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
