"use client";

import { useState } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { Icon } from "@/components/ui/Icons";
import { Skeleton } from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import {
  useGetTransactionDetailsQuery,
  type BalanceTransaction,
  type TxnKind,
  type TxnStatus,
} from "@/store/apiSlice";
import { cn, formatDate, formatTime, mfsTypeLabel, timeAgo } from "@/lib/cn";

const KIND_LABEL: Record<TxnKind, string> = {
  deposit: "Deposit",
  withdrawal: "Withdrawal",
  adjustment: "Adjustment",
  transfer: "Transfer",
  reversal: "Reversal",
};

const STATUS_STYLE: Record<TxnStatus, { label: string; badge: string; dot: string }> = {
  draft: { label: "Draft", badge: "bg-slate-100 text-slate-700 ring-slate-200", dot: "bg-slate-400" },
  pending: { label: "Pending", badge: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  processing: { label: "Processing", badge: "bg-sky-50 text-sky-800 ring-sky-200", dot: "bg-sky-500" },
  completed: { label: "Completed", badge: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500" },
  failed: { label: "Rejected", badge: "bg-rose-50 text-rose-800 ring-rose-200", dot: "bg-rose-500" },
  cancelled: { label: "Cancelled", badge: "bg-slate-100 text-slate-600 ring-slate-200", dot: "bg-slate-400" },
  reversed: { label: "Reversed", badge: "bg-violet-50 text-violet-800 ring-violet-200", dot: "bg-violet-500" },
};

function countryFlag(code?: string): string {
  const c = (code || "").trim().toUpperCase();
  if (c.length !== 2) return "";
  const base = 0x1f1e6;
  return String.fromCodePoint(base + c.charCodeAt(0) - 65, base + c.charCodeAt(1) - 65);
}

function DetailRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 text-[12.5px]">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span
        className={cn(
          "text-right font-medium text-slate-900 break-all",
          mono && "font-mono text-[12px]"
        )}
      >
        {value}
      </span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5">
      <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
        {title}
      </p>
      <div className="divide-y divide-slate-200/60">{children}</div>
    </div>
  );
}

export function TransactionDetailsDrawer({
  txn,
  onClose,
}: {
  txn: BalanceTransaction | null;
  onClose: () => void;
}) {
  const [copiedTrx, setCopiedTrx] = useState(false);
  const { data, isLoading } = useGetTransactionDetailsQuery(txn?.id ?? 0, {
    skip: !txn,
  });

  const t = data?.transaction ?? txn;
  const sess = data?.session;
  const geo = data?.geo;
  const st = t ? STATUS_STYLE[t.status] ?? STATUS_STYLE.pending : STATUS_STYLE.pending;
  const trxValue = t?.trx_id || sess?.trx_id || "";

  const countryCode = geo?.country_code || sess?.client_country || "";
  const countryName = geo?.country || countryCode || "";
  const flag = countryFlag(countryCode);
  const locationParts = [geo?.city, geo?.region].filter(Boolean).join(", ");

  return (
    <Drawer
      open={txn !== null}
      onClose={onClose}
      title={t ? `Transaction · ${t.reference}` : "Transaction details"}
      subtitle={
        t
          ? `${t.user_name} · ${KIND_LABEL[t.kind] ?? t.kind} (${t.type.toUpperCase()})`
          : ""
      }
    >
      {!t ? null : (
        <div className="space-y-3.5">
          {/* Summary Banner */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
            <div>
              <p className="text-[11px] font-medium text-slate-500">
                {KIND_LABEL[t.kind] ?? t.kind} Amount
              </p>
              <p className="mt-0.5 text-xl font-bold text-slate-900">
                {t.type === "credit" ? "+" : "-"}
                <Money amount={t.amount} />
              </p>
            </div>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ring-1 ring-inset",
                st.badge
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", st.dot)} />
              {st.label}
            </span>
          </div>

          {isLoading && (
            <div className="space-y-2 rounded-xl border border-slate-200/80 p-3">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          )}

          {/* Client & Country / Network Info */}
          {(sess || geo) && (
            <Section title="Client & Location">
              <DetailRow
                label="Country"
                value={
                  countryName ? (
                    <span className="inline-flex items-center gap-1.5">
                      {flag && <span>{flag}</span>}
                      <span>{countryName}</span>
                      {countryCode && geo?.country && (
                        <span className="text-slate-400">({countryCode})</span>
                      )}
                    </span>
                  ) : (
                    <span className="text-slate-400">Unavailable</span>
                  )
                }
              />
              {locationParts && <DetailRow label="City / Region" value={locationParts} />}
              <DetailRow
                label="Client IP"
                value={geo?.ip || sess?.client_ip || <span className="text-slate-400">—</span>}
                mono
              />
              {geo?.isp && <DetailRow label="ISP / Network" value={geo.isp} />}
              {sess?.user_agent && (
                <DetailRow
                  label="User Agent"
                  value={
                    <span className="text-[11px] font-normal text-slate-700">
                      {sess.user_agent}
                    </span>
                  }
                />
              )}
            </Section>
          )}

          {/* Payment & MFS */}
          <Section title="Payment & MFS">
            <DetailRow label="Reference" value={t.reference} mono />
            <DetailRow
              label="Method"
              value={
                <span className="capitalize">
                  {t.method}
                  {t.mfs_type ? ` · ${mfsTypeLabel(t.mfs_type)}` : ""}
                </span>
              }
            />
            {t.mfs_number && <DetailRow label="Receiver Number" value={t.mfs_number} mono />}
            <DetailRow
              label="From Number"
              value={
                t.from_number || sess?.from_number ? (
                  t.from_number || sess?.from_number
                ) : (
                  <span className="text-slate-400">Not submitted</span>
                )
              }
              mono={Boolean(t.from_number || sess?.from_number)}
            />
            <DetailRow
              label="TrxID"
              value={
                trxValue ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span>{trxValue}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard?.writeText(trxValue);
                        setCopiedTrx(true);
                        setTimeout(() => setCopiedTrx(false), 1500);
                      }}
                      title="Copy TrxID"
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10.5px] font-medium text-slate-600 hover:bg-slate-100"
                    >
                      {copiedTrx ? (
                        <>
                          <Icon.Check width={11} height={11} className="text-emerald-600" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Icon.Copy width={11} height={11} />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </span>
                ) : (
                  <span className="text-slate-400">Not submitted</span>
                )
              }
              mono={Boolean(trxValue)}
            />
            {sess && (
              <>
                <DetailRow label="Session Token" value={sess.token} mono />
                <DetailRow
                  label="Session Status"
                  value={<span className="capitalize">{sess.status}</span>}
                />
                {sess.expires_at && (
                  <DetailRow
                    label="Session Expires"
                    value={`${formatDate(sess.expires_at)} ${formatTime(sess.expires_at)}`}
                  />
                )}
              </>
            )}
          </Section>

          {/* Financial Breakdown */}
          <Section title="Financial Breakdown">
            <DetailRow label="Gross Amount" value={<Money amount={t.amount} />} />
            {typeof t.charge_amount === "number" && t.charge_amount > 0 && (
              <DetailRow label="Charge" value={<Money amount={t.charge_amount} />} />
            )}
            {typeof t.commission_amount === "number" && t.commission_amount > 0 && (
              <DetailRow label="Commission" value={<Money amount={t.commission_amount} />} />
            )}
            {typeof t.admin_profit === "number" && t.admin_profit !== 0 && (
              <DetailRow label="Admin Profit" value={<Money amount={t.admin_profit} />} />
            )}
            {typeof t.net_amount === "number" && (
              <DetailRow label="Net Amount" value={<Money amount={t.net_amount} />} />
            )}
            {typeof t.balance_before === "number" && (
              <DetailRow label="Balance Before" value={<Money amount={t.balance_before} />} />
            )}
            <DetailRow label="Balance After" value={<Money amount={t.balance_after} />} />
            {t.held_after > 0 && (
              <DetailRow label="Held After" value={<Money amount={t.held_after} />} />
            )}
          </Section>

          {/* Account & Audit Trail */}
          <Section title="Account & Audit Trail">
            <DetailRow
              label="Account"
              value={`${t.user_name} (${t.user_role})`}
            />
            {t.counterparty_name && (
              <DetailRow
                label="Counterparty"
                value={`${t.counterparty_name}${t.counterparty_role ? ` (${t.counterparty_role})` : ""}`}
              />
            )}
            {t.requested_by_name && (
              <DetailRow label="Requested By" value={t.requested_by_name} />
            )}
            {t.created_by_name && <DetailRow label="Created By" value={t.created_by_name} />}
            {t.reviewed_by_name && <DetailRow label="Reviewed By" value={t.reviewed_by_name} />}
            {t.note && <DetailRow label="Note" value={t.note} />}
            {t.review_note && <DetailRow label="Review Note" value={t.review_note} />}
            <DetailRow
              label="Created"
              value={`${formatDate(t.created_at)} ${formatTime(t.created_at)} (${timeAgo(t.created_at)})`}
            />
            {t.submitted_at && (
              <DetailRow
                label="Submitted"
                value={`${formatDate(t.submitted_at)} ${formatTime(t.submitted_at)}`}
              />
            )}
            {t.reviewed_at && (
              <DetailRow
                label="Reviewed"
                value={`${formatDate(t.reviewed_at)} ${formatTime(t.reviewed_at)}`}
              />
            )}
            {t.settled_at && (
              <DetailRow
                label="Settled"
                value={`${formatDate(t.settled_at)} ${formatTime(t.settled_at)}`}
              />
            )}
            {t.mirror_of && <DetailRow label="Mirror Of" value={`#${t.mirror_of}`} mono />}
            {t.reversal_of && <DetailRow label="Reversal Of" value={`#${t.reversal_of}`} mono />}
            {t.linked_id && <DetailRow label="Linked Txn" value={`#${t.linked_id}`} mono />}
          </Section>

          {data?.upstream && (
            <Section title="Upstream API Trace">
              <DetailRow
                label="HTTP Status"
                value={data.upstream.http_status > 0 ? `HTTP ${data.upstream.http_status}` : "NET ERR"}
                mono
              />
              {data.upstream.curl && (
                <div className="px-3.5 py-2.5">
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    cURL
                  </p>
                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] text-sky-300">
                    {data.upstream.curl}
                  </pre>
                </div>
              )}
              {data.upstream.request_body && (
                <div className="px-3.5 py-2.5">
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Request Body
                  </p>
                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] text-slate-200">
                    {data.upstream.request_body}
                  </pre>
                </div>
              )}
              {data.upstream.response_body && (
                <div className="px-3.5 py-2.5">
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Response Body
                  </p>
                  <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] text-emerald-300">
                    {data.upstream.response_body}
                  </pre>
                </div>
              )}
            </Section>
          )}
        </div>
      )}
    </Drawer>
  );
}
