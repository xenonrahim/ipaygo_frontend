"use client";

import { useState } from "react";
import { type User } from "@/store/authSlice";
import { useGetUserUpstreamQuery } from "@/store/apiSlice";
import { Modal } from "@/components/ui/Modal";
import { Badge, Button, Skeleton } from "@/components/ui/primitives";

function formatJson(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2);
  } catch {
    return trimmed;
  }
}

function CopyRow({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-3.5 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
        <p className={`mt-0.5 break-all text-[12.5px] text-slate-900 ${mono ? "font-mono" : ""}`}>
          {value || "—"}
        </p>
      </div>
      {value && (
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          }}
          className="shrink-0 cursor-pointer rounded-lg border border-line bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      )}
    </div>
  );
}

export function UserUpstreamModal({
  target,
  onClose,
  onRetrySync,
  retrying = false,
}: {
  target: User | null;
  onClose: () => void;
  onRetrySync?: (user: User) => void;
  retrying?: boolean;
}) {
  const { data, isLoading, isError, refetch } = useGetUserUpstreamQuery(target?.id ?? 0, {
    skip: !target,
  });
  const [copiedRaw, setCopiedRaw] = useState(false);

  const rawText = (() => {
    if (!data) return "";
    if (data.upstream_response?.trim()) {
      return formatJson(data.upstream_response);
    }
    if (data.synced) {
      return JSON.stringify(
        {
          success: true,
          member_id: data.upstream_member_id,
          username: data.upstream_username,
          public_key: data.upstream_public_key,
          access_key: data.upstream_access_key,
        },
        null,
        2
      );
    }
    return "";
  })();

  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      title={target ? `Upstream Panel Response — ${target.name}` : "Upstream Panel Response"}
      subtitle={target ? `${target.email} · POST /api/gateway/create_user` : undefined}
      maxWidth="max-w-2xl"
      footer={
        <div className="flex items-center justify-between gap-2">
          <Button size="sm" variant="secondary" onClick={() => refetch()} disabled={isLoading}>
            Refresh
          </Button>
          <div className="flex items-center gap-2">
            {target && !data?.synced && onRetrySync && (
              <Button
                size="sm"
                variant="primary"
                loading={retrying}
                onClick={() => onRetrySync(target)}
              >
                Retry panel sync
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      }
    >
      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      ) : isError || !data ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[12.5px] font-medium text-rose-700">
          Failed to load upstream panel response.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              className={
                data.synced
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                  : "bg-amber-50 text-amber-700 ring-amber-600/20"
              }
            >
              {data.synced ? "Synced to upstream panel" : "Not synced"}
            </Badge>
            {data.upstream_member_id && (
              <span className="font-mono text-[12px] font-semibold text-slate-700">
                Panel #{data.upstream_member_id}
              </span>
            )}
          </div>

          {data.upstream_sync_error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700">
              {data.upstream_sync_error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <CopyRow label="Member ID" value={data.upstream_member_id} />
            <CopyRow label="Username" value={data.upstream_username} />
            <CopyRow label="Public Key" value={data.upstream_public_key} />
            <CopyRow label="Access Key" value={data.upstream_access_key} />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
                Upstream JSON Response
              </p>
              {rawText && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(rawText);
                    setCopiedRaw(true);
                    setTimeout(() => setCopiedRaw(false), 1600);
                  }}
                  className="cursor-pointer rounded-md border border-line bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  {copiedRaw ? "Copied" : "Copy JSON"}
                </button>
              )}
            </div>
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-950 p-3.5 font-mono text-[11.5px] leading-relaxed text-emerald-300">
              {rawText || "(No upstream response recorded yet)"}
            </pre>
          </div>
        </div>
      )}
    </Modal>
  );
}
