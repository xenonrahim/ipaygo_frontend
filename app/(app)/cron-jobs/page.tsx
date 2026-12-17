"use client";

import { useState } from "react";
import { useAppDispatch, usePermissions } from "@/store/hooks";
import { pushToast } from "@/store/uiSlice";
import {
  useGetCronJobsQuery,
  useRunCronJobMutation,
  useUpdateCronJobMutation,
  type CronJobInfo,
} from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  PageHeader,
  Skeleton,
  StatCard,
  Switch,
} from "@/components/ui/primitives";
import { cn, timeAgo } from "@/lib/cn";

function formatInterval(secs: number): string {
  if (secs < 60) return `${secs}s`;
  if (secs % 60 === 0) return `${secs / 60}m`;
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}m ${s}s`;
}

function formatTimeShort(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export default function CronJobsPage() {
  const dispatch = useAppDispatch();
  const { has } = usePermissions();
  const canManage = has("roles:manage", "balance:manage");

  const { data, isLoading, isFetching, refetch } = useGetCronJobsQuery(undefined, {
    skip: !canManage,
    pollingInterval: 10000,
  });
  const [updateCronJob] = useUpdateCronJobMutation();
  const [runCronJob] = useRunCronJobMutation();

  const [draftIntervals, setDraftIntervals] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);

  if (!canManage) {
    return (
      <>
        <PageHeader title="Cron Jobs" icon={<Icon.Clock width={20} height={20} />} />
        <Card>
          <EmptyState
            icon={<Icon.Shield width={20} height={20} />}
            title="No access"
            body="Only administrators can view and modify background cron schedules."
          />
        </Card>
      </>
    );
  }

  const jobs = data?.cron_jobs ?? [];
  const activeCount = jobs.filter((j) => j.enabled).length;
  const editableCount = jobs.filter((j) => j.editable).length;
  const totalRuns = jobs.reduce((sum, j) => sum + (j.run_count || 0), 0);

  const handleSaveInterval = async (job: CronJobInfo) => {
    const raw = draftIntervals[job.id] ?? String(job.interval_seconds);
    const parsed = Math.round(Number(raw));
    if (!Number.isFinite(parsed) || parsed < job.min_seconds || parsed > job.max_seconds) {
      dispatch(
        pushToast({
          tone: "danger",
          title: "Invalid interval",
          body: `Enter a value between ${job.min_seconds}s and ${job.max_seconds}s.`,
        })
      );
      return;
    }
    setSavingId(job.id);
    try {
      await updateCronJob({ id: job.id, interval_seconds: parsed }).unwrap();
      setDraftIntervals((prev) => {
        const next = { ...prev };
        delete next[job.id];
        return next;
      });
      dispatch(
        pushToast({
          tone: "success",
          title: "Schedule updated",
          body: `${job.name} now runs every ${formatInterval(parsed)}.`,
        })
      );
    } catch (err: unknown) {
      const msg =
        typeof err === "object" && err && "data" in err
          ? ((err as { data?: { error?: string } }).data?.error ?? "Could not update schedule.")
          : "Could not update schedule.";
      dispatch(pushToast({ tone: "danger", title: "Update failed", body: msg }));
    } finally {
      setSavingId(null);
    }
  };

  const handleToggle = async (job: CronJobInfo, enabled: boolean) => {
    setSavingId(job.id);
    try {
      await updateCronJob({ id: job.id, enabled }).unwrap();
      dispatch(
        pushToast({
          tone: enabled ? "success" : "info",
          title: enabled ? "Cron job enabled" : "Cron job paused",
          body: job.name,
        })
      );
    } catch (err: unknown) {
      const msg =
        typeof err === "object" && err && "data" in err
          ? ((err as { data?: { error?: string } }).data?.error ?? "Could not update status.")
          : "Could not update status.";
      dispatch(pushToast({ tone: "danger", title: "Update failed", body: msg }));
    } finally {
      setSavingId(null);
    }
  };

  const handleRunNow = async (job: CronJobInfo) => {
    setRunningId(job.id);
    try {
      await runCronJob(job.id).unwrap();
      dispatch(
        pushToast({
          tone: "success",
          title: "Cron job executed",
          body: `${job.name} completed.`,
        })
      );
    } catch (err: unknown) {
      const msg =
        typeof err === "object" && err && "data" in err
          ? ((err as { data?: { error?: string } }).data?.error ?? "Could not run job.")
          : "Could not run job.";
      dispatch(pushToast({ tone: "danger", title: "Run failed", body: msg }));
    } finally {
      setRunningId(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Cron Jobs"
        description="Monitor background workers, inspect last/next run times, and modify execution intervals live."
        icon={<Icon.Clock width={20} height={20} />}
        action={
          <Button
            variant="secondary"
            size="sm"
            loading={isFetching}
            onClick={() => refetch()}
          >
            Refresh
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Cron Jobs"
          value={isLoading ? "—" : String(jobs.length)}
          icon={<Icon.Clock width={16} height={16} />}
          tone="brand"
          footnote="Registered background workers"
        />
        <StatCard
          label="Active Schedules"
          value={isLoading ? "—" : `${activeCount} / ${jobs.length}`}
          icon={<Icon.Check width={16} height={16} />}
          tone="emerald"
          footnote="Currently running"
        />
        <StatCard
          label="Configurable"
          value={isLoading ? "—" : String(editableCount)}
          icon={<Icon.Settings width={16} height={16} />}
          tone="violet"
          footnote="Live interval editing"
        />
        <StatCard
          label="Total Runs (Uptime)"
          value={isLoading ? "—" : totalRuns.toLocaleString()}
          icon={<Icon.Trend width={16} height={16} />}
          tone="sky"
          footnote="Since last server start"
        />
      </div>

      <Card>
        <CardHeader
          title="Background Cron Schedules"
          subtitle="Changes take effect immediately without restarting the backend"
        />
        {isLoading ? (
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <EmptyState
            icon={<Icon.Clock width={20} height={20} />}
            title="No cron jobs found"
            body="No background workers are registered."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12.5px]">
              <thead className="border-y border-line-soft bg-slate-50/70 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Job</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Interval (Seconds)</th>
                  <th className="px-3 py-2.5">Last Run</th>
                  <th className="px-3 py-2.5">Next Run</th>
                  <th className="px-3 py-2.5 text-right">Runs / Duration</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {jobs.map((job) => {
                  const draftVal = draftIntervals[job.id] ?? String(job.interval_seconds);
                  const isDirty =
                    draftIntervals[job.id] !== undefined &&
                    Number(draftIntervals[job.id]) !== job.interval_seconds;

                  return (
                    <tr key={job.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="max-w-[300px] px-4 py-3">
                        <p className="font-semibold text-slate-900">{job.name}</p>
                        <p className="mt-0.5 text-[11.5px] leading-4 text-slate-500">
                          {job.description}
                        </p>
                        <p className="mt-1 font-mono text-[10.5px] text-slate-400">{job.id}</p>
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          {job.editable && (
                            <Switch
                              checked={job.enabled}
                              disabled={savingId === job.id}
                              onChange={() => void handleToggle(job, !job.enabled)}
                            />
                          )}
                          <Badge
                            className={
                              job.enabled
                                ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                                : "bg-slate-100 text-slate-600 ring-slate-500/15"
                            }
                            dot={job.enabled ? "bg-emerald-500" : "bg-slate-400"}
                          >
                            {job.enabled ? "Active" : "Paused"}
                          </Badge>
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        {job.editable ? (
                          <div className="flex items-center gap-1.5">
                            <Input
                              type="number"
                              min={job.min_seconds}
                              max={job.max_seconds}
                              value={draftVal}
                              onChange={(e) =>
                                setDraftIntervals((prev) => ({
                                  ...prev,
                                  [job.id]: e.target.value,
                                }))
                              }
                              className="h-8 w-20 text-center font-mono text-[12px]"
                              aria-label={`${job.name} interval in seconds`}
                            />
                            <span className="text-[11.5px] text-slate-500">
                              sec ({formatInterval(Number(draftVal) || job.interval_seconds)})
                            </span>
                            {isDirty && (
                              <Button
                                size="sm"
                                variant="primary"
                                loading={savingId === job.id}
                                onClick={() => handleSaveInterval(job)}
                              >
                                Save
                              </Button>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 font-mono text-[11.5px] text-slate-700">
                            Every {formatInterval(job.interval_seconds)} (fixed)
                          </span>
                        )}
                        {job.editable && (
                          <p className="mt-1 text-[10.5px] text-slate-400">
                            Allowed: {job.min_seconds}s – {job.max_seconds}s
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-3 text-slate-700">
                        {job.last_run_at ? (
                          <div>
                            <p className="font-medium text-slate-800">{timeAgo(job.last_run_at)}</p>
                            <p className="font-mono text-[10.5px] text-slate-400">
                              {formatTimeShort(job.last_run_at)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">Not recorded yet</span>
                        )}
                      </td>

                      <td className="px-3 py-3 text-slate-700">
                        {job.enabled && job.next_run_at ? (
                          <div>
                            <p className="font-medium text-slate-800">
                              {formatTimeShort(job.next_run_at)}
                            </p>
                            <p className="text-[10.5px] text-slate-400">
                              every {formatInterval(job.interval_seconds)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">
                            {job.enabled ? `Every ${formatInterval(job.interval_seconds)}` : "Paused"}
                          </span>
                        )}
                      </td>

                      <td className="tnum px-3 py-3 text-right">
                        <p className="font-semibold text-slate-800">
                          {job.run_count.toLocaleString()} runs
                        </p>
                        <p className="text-[11px] text-slate-400">{job.last_duration_ms} ms</p>
                      </td>

                      <td className="px-4 py-3 text-right">
                        {job.runnable ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={runningId === job.id}
                            onClick={() => handleRunNow(job)}
                          >
                            Run now
                          </Button>
                        ) : (
                          <span className={cn("text-[11px] text-slate-400")}>Auto</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
