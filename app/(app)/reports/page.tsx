"use client";

import { useMemo, useState } from "react";
import { usePermissions } from "@/store/hooks";
import {
  useGetProfitSummaryQuery,
  useGetTransactionsQuery,
  useGetUsersQuery,
  type TxnKind,
  type TxnStatus,
} from "@/store/apiSlice";
import { Icon } from "@/components/ui/Icons";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  Select,
  Skeleton,
  StatCard,
} from "@/components/ui/primitives";
import { Money } from "@/components/ui/preview";
import { Pagination, usePagination } from "@/components/ui/Pagination";
import { cn, formatDate, mfsTypeLabel, roleStyle } from "@/lib/cn";

const ROLES = ["admin", "merchant", "partner", "agent"] as const;

type ReportTab = "overview" | "agents" | "balances" | "ledger";
type DatePreset = "all" | "today" | "7d" | "30d" | "month";

const KIND_LABELS: Record<TxnKind, string> = {
  deposit: "Deposit",
  withdrawal: "Withdrawal",
  transfer: "Transfer",
  adjustment: "Adjustment",
  reversal: "Reversal",
};

const STATUS_BADGE: Record<TxnStatus, { label: string; cls: string; dot: string }> = {
  draft: { label: "Draft", cls: "bg-slate-100 text-slate-600 ring-slate-500/15", dot: "bg-slate-400" },
  pending: { label: "Pending", cls: "bg-amber-50 text-amber-700 ring-amber-600/15", dot: "bg-amber-500" },
  processing: { label: "Processing", cls: "bg-sky-50 text-sky-700 ring-sky-600/15", dot: "bg-sky-500" },
  completed: { label: "Completed", cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/15", dot: "bg-emerald-500" },
  failed: { label: "Rejected", cls: "bg-rose-50 text-rose-700 ring-rose-600/15", dot: "bg-rose-500" },
  cancelled: { label: "Cancelled", cls: "bg-slate-100 text-slate-600 ring-slate-500/15", dot: "bg-slate-400" },
  reversed: { label: "Reversed", cls: "bg-slate-100 text-slate-600 ring-slate-500/15", dot: "bg-slate-400" },
};

function toISODateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function csvCell(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function escapeHtml(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function downloadCsvFile(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const lines = [
    headers.map(csvCell).join(","),
    ...rows.map((r) => r.map(csvCell).join(",")),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadExcelFile(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
) {
  const headHtml = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const bodyHtml = rows
    .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`)
    .join("");
  const html = `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="UTF-8" /><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>${escapeHtml(sheetName)}</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head>
<body><table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></body>
</html>`;
  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const { user, canReadUsers, has } = usePermissions();
  const canReadTxns = has("transactions:read");
  const isPartner = user?.role === "partner";
  const isAdminView =
    user?.role === "admin" || (has("balance:manage") && !isPartner);

  const { data: usersData, isLoading: loadingUsers } = useGetUsersQuery(undefined, {
    skip: (!isAdminView && !isPartner) || !canReadUsers,
  });
  const { data: txnData, isLoading: loadingTxns } = useGetTransactionsQuery(
    { limit: 500 },
    { skip: !canReadTxns }
  );
  const { data: profit } = useGetProfitSummaryQuery(undefined, {
    skip: !isAdminView,
  });

  const [tab, setTab] = useState<ReportTab>("overview");
  const [preset, setPreset] = useState<DatePreset>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [accountF, setAccountF] = useState("");
  const [methodF, setMethodF] = useState("");
  const [kindF, setKindF] = useState<TxnKind | "">("");
  const [statusF, setStatusF] = useState<TxnStatus | "">("completed");
  const [query, setQuery] = useState("");
  const [balanceRoleF, setBalanceRoleF] = useState<string>("");

  const users = useMemo(() => usersData?.users ?? [], [usersData]);
  const allTxns = useMemo(() => txnData?.transactions ?? [], [txnData]);

  const applyPreset = (p: DatePreset) => {
    setPreset(p);
    const now = new Date();
    if (p === "all") {
      setDateFrom("");
      setDateTo("");
      return;
    }
    const end = toISODateInput(now);
    const start = new Date(now);
    if (p === "today") {
      setDateFrom(end);
      setDateTo(end);
      return;
    }
    if (p === "7d") {
      start.setDate(start.getDate() - 6);
    } else if (p === "30d") {
      start.setDate(start.getDate() - 29);
    } else if (p === "month") {
      start.setDate(1);
    }
    setDateFrom(toISODateInput(start));
    setDateTo(end);
  };

  const accountOptions = useMemo(() => {
    const map = new Map<number, { id: number; name: string; role: string }>();
    for (const u of users) {
      map.set(u.id, { id: u.id, name: u.name, role: u.role });
    }
    for (const t of allTxns) {
      if (!map.has(t.user_id)) {
        map.set(t.user_id, { id: t.user_id, name: t.user_name, role: t.user_role });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [users, allTxns]);

  const selectedAccount = useMemo(
    () => (accountF ? users.find((u) => String(u.id) === accountF) ?? null : null),
    [accountF, users]
  );

  const methodOptions = useMemo(() => {
    const set = new Set<string>();
    for (const t of allTxns) {
      const m = (t.mfs_provider || t.method || "").toLowerCase();
      if (m) set.add(m);
    }
    return Array.from(set).sort();
  }, [allTxns]);

  const filteredTxns = useMemo(() => {
    const q = query.trim().toLowerCase();
    const fromMs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toMs = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

    return allTxns.filter((t) => {
      if (statusF && t.status !== statusF) return false;
      if (kindF && t.kind !== kindF) return false;
      if (accountF && String(t.user_id) !== accountF) return false;
      if (methodF && (t.mfs_provider || t.method || "").toLowerCase() !== methodF) return false;
      if (fromMs !== null || toMs !== null) {
        const ts = new Date(t.created_at).getTime();
        if (fromMs !== null && ts < fromMs) return false;
        if (toMs !== null && ts > toMs) return false;
      }
      if (
        q &&
        !t.reference.toLowerCase().includes(q) &&
        !t.user_name.toLowerCase().includes(q) &&
        !(t.counterparty_name ?? "").toLowerCase().includes(q) &&
        !(t.mfs_number ?? "").toLowerCase().includes(q) &&
        !(t.note ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allTxns, statusF, kindF, accountF, methodF, dateFrom, dateTo, query]);

  const pg = usePagination(filteredTxns, 20);

  // Metrics calculated from filteredTxns
  const summary = useMemo(() => {
    let credited = 0;
    let creditCount = 0;
    let debited = 0;
    let debitCount = 0;
    let charges = 0;
    let commissions = 0;
    let adminProfit = 0;

    for (const t of filteredTxns) {
      if (t.type === "credit") {
        credited += t.amount;
        creditCount += 1;
      } else {
        debited += t.amount;
        debitCount += 1;
      }
      charges += t.charge_amount ?? 0;
      commissions += t.commission_amount ?? 0;
      adminProfit += t.admin_profit ?? 0;
    }

    return {
      credited,
      creditCount,
      debited,
      debitCount,
      netFlow: credited - debited,
      charges,
      commissions,
      adminProfit,
    };
  }, [filteredTxns]);

  // Daily cashflow series (last 10 active days in filtered range)
  const dailySeries = useMemo(() => {
    const map = new Map<string, { day: string; credit: number; debit: number; count: number }>();
    for (const t of filteredTxns) {
      const day = t.created_at.slice(0, 10);
      const cur = map.get(day) ?? { day, credit: 0, debit: 0, count: 0 };
      if (t.type === "credit") cur.credit += t.amount;
      else cur.debit += t.amount;
      cur.count += 1;
      map.set(day, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => a.day.localeCompare(b.day))
      .slice(-10);
  }, [filteredTxns]);

  const maxDailyVal = Math.max(
    1,
    ...dailySeries.flatMap((d) => [d.credit, d.debit])
  );

  // Breakdown by transaction kind
  const kindBreakdown = useMemo(() => {
    const map = new Map<TxnKind, { kind: TxnKind; count: number; volume: number }>();
    for (const t of filteredTxns) {
      const cur = map.get(t.kind) ?? { kind: t.kind, count: 0, volume: 0 };
      cur.count += 1;
      cur.volume += t.amount;
      map.set(t.kind, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.volume - a.volume);
  }, [filteredTxns]);

  // MFS operator & type breakdown from filteredTxns
  const operatorBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        provider: string;
        mfs_type: string;
        count: number;
        volume: number;
        charges: number;
        commissions: number;
        profit: number;
      }
    >();
    for (const t of filteredTxns) {
      const provider = (t.mfs_provider || t.method || "manual").toLowerCase();
      const mfs_type = (t.mfs_type || "standard").toLowerCase();
      const key = `${provider}:${mfs_type}`;
      const cur = map.get(key) ?? {
        provider,
        mfs_type,
        count: 0,
        volume: 0,
        charges: 0,
        commissions: 0,
        profit: 0,
      };
      cur.count += 1;
      cur.volume += t.amount;
      cur.charges += t.charge_amount ?? 0;
      cur.commissions += t.commission_amount ?? 0;
      cur.profit += t.admin_profit ?? 0;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.volume - a.volume);
  }, [filteredTxns]);

  const agentReportRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const agents = users.filter((u) => {
      if (u.role !== "agent") return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.partner_name && u.partner_name.toLowerCase().includes(q))
      );
    });

    const partnerDepPct = user?.role === "partner" ? user.deposit_commission_pct ?? 0 : 0;
    const partnerWdrPct = user?.role === "partner" ? user.withdraw_commission_pct ?? 0 : 0;

    return agents
      .map((agent) => {
        let txnCount = 0;
        let depositVolume = 0;
        let withdrawVolume = 0;
        let settlementCount = 0;
        let settlementVolume = 0;
        let agentCommission = 0;
        let partnerEstMargin = 0;

        for (const t of filteredTxns) {
          if (t.method === "mirror") continue;
          const belongs = t.user_id === agent.id || t.counterparty_id === agent.id;
          if (!belongs) continue;

          txnCount += 1;
          const comm = t.commission_amount ?? 0;
          agentCommission += comm;

          const isSettlement = Boolean(t.note?.startsWith("Settlement"));
          if (isSettlement) {
            settlementCount += 1;
            settlementVolume += t.amount;
          }

          if (t.kind === "deposit") {
            depositVolume += t.amount;
            if (isPartner && partnerDepPct > 0) {
              const gross = Math.round(t.amount * partnerDepPct) / 100;
              partnerEstMargin += Math.max(0, gross - comm);
            }
          } else if (t.kind === "withdrawal") {
            withdrawVolume += t.amount;
            if (isPartner && partnerWdrPct > 0) {
              const gross = Math.round(t.amount * partnerWdrPct) / 100;
              partnerEstMargin += Math.max(0, gross - comm);
            }
          }
        }

        const totalVolume = depositVolume + withdrawVolume;
        return {
          agent,
          txnCount,
          depositVolume,
          withdrawVolume,
          settlementCount,
          settlementVolume,
          agentCommission,
          partnerEstMargin,
          totalVolume,
        };
      })
      .sort((a, b) => b.totalVolume - a.totalVolume || b.txnCount - a.txnCount);
  }, [users, filteredTxns, query, user, isPartner]);

  const agentReportTotals = useMemo(() => {
    let active = 0;
    let offline = 0;
    let totalVolume = 0;
    let settlementVolume = 0;
    let agentCommission = 0;
    let partnerMargin = 0;
    for (const r of agentReportRows) {
      if (r.agent.is_active) active += 1;
      else offline += 1;
      totalVolume += r.totalVolume;
      settlementVolume += r.settlementVolume;
      agentCommission += r.agentCommission;
      partnerMargin += r.partnerEstMargin;
    }
    return { active, offline, totalVolume, settlementVolume, agentCommission, partnerMargin };
  }, [agentReportRows]);

  if (!user) return null;

  const totalBalance = users.reduce((s, u) => s + u.balance, 0);
  const byRole = ROLES.map((r) => ({
    role: r,
    balance: users.filter((u) => u.role === r).reduce((s, u) => s + u.balance, 0),
    count: users.filter((u) => u.role === r).length,
  }));
  const maxBal = Math.max(1, ...byRole.map((b) => Math.abs(b.balance)));
  const isMerchant = user.role === "merchant";

  const ledgerExportHeaders = [
    "Date",
    "Reference",
    "Account",
    "Role",
    "Counterparty",
    "Kind",
    "Method",
    "MFS Type",
    "MFS Number",
    "Debit",
    "Credit",
    "Fee",
    "Commission",
    "Balance Before",
    "Balance After",
    "Status",
    "Note",
  ];

  const ledgerExportRows = () =>
    filteredTxns.map((t) => [
      new Date(t.created_at).toISOString(),
      t.reference,
      t.user_name,
      t.user_role,
      t.counterparty_name ?? "",
      t.kind,
      t.mfs_provider || t.method,
      t.mfs_type ?? "",
      t.mfs_number ?? "",
      t.type === "debit" ? t.amount : "",
      t.type === "credit" ? t.amount : "",
      t.charge_amount ?? 0,
      t.commission_amount ?? 0,
      t.balance_before ?? 0,
      t.balance_after,
      t.status,
      t.note ?? "",
    ]);

  const exportCsv = () => {
    downloadCsvFile(
      `ledger-report-${toISODateInput(new Date())}.csv`,
      ledgerExportHeaders,
      ledgerExportRows()
    );
  };

  const exportExcel = () => {
    downloadExcelFile(
      `ledger-report-${toISODateInput(new Date())}.xls`,
      "Ledger Report",
      ledgerExportHeaders,
      ledgerExportRows()
    );
  };

  const agentExportHeaders = [
    "Agent",
    "Email",
    "Status",
    ...(isAdminView ? ["Partner"] : []),
    "Balance",
    "Transactions",
    "Deposit Volume",
    "Withdrawal Volume",
    "Total Volume",
    "Settlements",
    "Settlement Volume",
    "Agent Commission",
    ...(isPartner ? ["Partner Est. Margin"] : []),
  ];

  const agentExportRows = () =>
    agentReportRows.map((r) => [
      r.agent.name,
      r.agent.email,
      r.agent.is_active ? "Active" : "Offline",
      ...(isAdminView ? [r.agent.partner_name ?? "—"] : []),
      r.agent.balance,
      r.txnCount,
      r.depositVolume,
      r.withdrawVolume,
      r.totalVolume,
      r.settlementCount,
      r.settlementVolume,
      r.agentCommission,
      ...(isPartner ? [Number(r.partnerEstMargin.toFixed(2))] : []),
    ]);

  const exportAgentCsv = () => {
    downloadCsvFile(
      `agent-commission-settlement-${toISODateInput(new Date())}.csv`,
      agentExportHeaders,
      agentExportRows()
    );
  };

  const exportAgentExcel = () => {
    downloadExcelFile(
      `agent-commission-settlement-${toISODateInput(new Date())}.xls`,
      "Agent Commission & Settlement",
      agentExportHeaders,
      agentExportRows()
    );
  };

  const hasFilters = Boolean(dateFrom || dateTo || accountF || methodF || kindF || query || statusF !== "completed");

  const resetFilters = () => {
    setPreset("all");
    setDateFrom("");
    setDateTo("");
    setAccountF("");
    setMethodF("");
    setKindF("");
    setStatusF("completed");
    setQuery("");
  };

  return (
    <>
      <PageHeader
        title="Reports & Ledger"
        description={
          isAdminView
            ? "Gateway-wide analytics, role balances, profit breakdown, and full running-balance ledger."
            : "Your live balance, period cashflow summary, MFS breakdown, and full ledger statement."
        }
        icon={<Icon.Chart width={20} height={20} />}
        action={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <Button
              variant="secondary"
              size="sm"
              icon={<Icon.Receipt width={14} height={14} />}
              onClick={() => window.print()}
            >
              Print statement
            </Button>
            {tab === "agents" ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={agentReportRows.length === 0}
                  icon={<Icon.ArrowDown width={14} height={14} />}
                  onClick={exportAgentCsv}
                >
                  Export CSV ({agentReportRows.length})
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={agentReportRows.length === 0}
                  icon={<Icon.ArrowDown width={14} height={14} />}
                  onClick={exportAgentExcel}
                >
                  Export Excel (.xls)
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={filteredTxns.length === 0}
                  icon={<Icon.ArrowDown width={14} height={14} />}
                  onClick={exportCsv}
                >
                  Export CSV ({filteredTxns.length})
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={filteredTxns.length === 0}
                  icon={<Icon.ArrowDown width={14} height={14} />}
                  onClick={exportExcel}
                >
                  Export Excel (.xls)
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* Unified Filter & Date Range Bar */}
      <Card className="mb-4 p-3.5 print:hidden">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Report Tabs */}
            <div className="h-scroll flex max-w-full items-center gap-1 overflow-x-auto whitespace-nowrap rounded-lg bg-sunken p-1">
              {(
                [
                  { id: "overview" as const, label: "Overview" },
                  ...(isPartner || isAdminView
                    ? [
                        {
                          id: "agents" as const,
                          label: isPartner
                            ? `Agent Report (${agentReportRows.length})`
                            : `Agent Commission (${agentReportRows.length})`,
                        },
                      ]
                    : []),
                  {
                    id: "balances" as const,
                    label:
                      isAdminView || isPartner
                        ? `Balance Summary (${users.length})`
                        : "Balance Summary",
                  },
                  {
                    id: "ledger" as const,
                    label: isAdminView
                      ? `Ledger & Profit (${filteredTxns.length})`
                      : `Ledger Statement (${filteredTxns.length})`,
                  },
                ]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "shrink-0 cursor-pointer rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-all",
                    tab === t.id
                      ? "bg-white text-slate-900 shadow-card"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Date Presets */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-sunken p-1">
              {(
                [
                  { id: "all", label: "All time" },
                  { id: "today", label: "Today" },
                  { id: "7d", label: "7D" },
                  { id: "30d", label: "30D" },
                  { id: "month", label: "This month" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={cn(
                    "cursor-pointer rounded-md px-2.5 py-1 text-[12px] font-medium transition-all",
                    preset === p.id
                      ? "bg-white text-slate-900 shadow-card"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 border-t border-line-soft pt-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
            <div className="relative">
              <Icon.Search
                width={14}
                height={14}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search ref, MFS, note…"
                className="h-9.5 w-full rounded-lg border border-line bg-white pl-8 pr-2.5 text-[12.5px] text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none"
              />
            </div>

            {isAdminView ? (
              <Select
                value={accountF}
                onChange={(e) => setAccountF(e.target.value)}
                aria-label="User / Account filter"
              >
                <option value="">All users (Everyone)</option>
                {accountOptions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({roleStyle(a.role).label})
                  </option>
                ))}
              </Select>
            ) : (
              <Select
                value={kindF}
                onChange={(e) => setKindF(e.target.value as TxnKind | "")}
                aria-label="Kind filter"
              >
                <option value="">All kinds</option>
                <option value="deposit">Deposit</option>
                <option value="withdrawal">Withdrawal</option>
                <option value="transfer">Transfer</option>
                <option value="adjustment">Adjustment</option>
                <option value="reversal">Reversal</option>
              </Select>
            )}

            <Select
              value={methodF}
              onChange={(e) => setMethodF(e.target.value)}
              aria-label="Operator filter"
            >
              <option value="">All operators</option>
              {methodOptions.map((m) => (
                <option key={m} value={m}>
                  {m[0].toUpperCase() + m.slice(1)}
                </option>
              ))}
            </Select>

            <Select
              value={statusF}
              onChange={(e) => setStatusF(e.target.value as TxnStatus | "")}
              aria-label="Status filter"
            >
              <option value="completed">Completed only</option>
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="failed">Rejected</option>
              <option value="reversed">Reversed</option>
            </Select>

            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setPreset("all");
                setDateFrom(e.target.value);
              }}
              aria-label="From date"
              title="From date"
              className="h-9.5 w-full rounded-lg border border-line bg-white px-2.5 text-[12.5px] text-slate-700 focus:border-brand-500 focus:outline-none"
            />

            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setPreset("all");
                  setDateTo(e.target.value);
                }}
                aria-label="To date"
                title="To date"
                className="h-9.5 w-full rounded-lg border border-line bg-white px-2.5 text-[12.5px] text-slate-700 focus:border-brand-500 focus:outline-none"
              />
              {hasFilters && (
                <Button size="sm" variant="ghost" onClick={resetFilters} title="Reset filters">
                  Reset
                </Button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Top KPI Cards */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {isAdminView ? (
          <StatCard
            label="Gateway total balance"
            value={<Money amount={totalBalance} />}
            icon={<Icon.Card width={18} height={18} />}
            tone="brand"
            footnote={`${users.length} accounts across gateway`}
          />
        ) : (
          <StatCard
            label="My current balance"
            value={<Money amount={user.balance} />}
            icon={<Icon.Card width={18} height={18} />}
            tone="brand"
            footnote="Available balance"
          />
        )}

        <StatCard
          label="Period credited (+)"
          value={<Money amount={summary.credited} />}
          icon={<Icon.Plus width={18} height={18} />}
          tone="emerald"
          footnote={`${summary.creditCount} credit entries`}
        />

        <StatCard
          label="Period debited (−)"
          value={<Money amount={summary.debited} />}
          icon={<Icon.Trend width={18} height={18} />}
          tone="amber"
          footnote={`${summary.debitCount} debit entries`}
        />

        {isAdminView ? (
          <StatCard
            label={hasFilters ? "Filtered admin profit" : "Net admin profit"}
            value={<Money amount={hasFilters ? summary.adminProfit : profit?.net_admin_profit ?? summary.adminProfit} />}
            icon={<Icon.Chart width={18} height={18} />}
            tone="violet"
            footnote={`fee ৳${(hasFilters ? summary.charges : profit?.total_charges ?? summary.charges).toLocaleString()} · comm ৳${(hasFilters ? summary.commissions : profit?.total_commissions ?? summary.commissions).toLocaleString()}`}
          />
        ) : (
          <StatCard
            label={isMerchant ? "Charges paid" : "Commission earned"}
            value={<Money amount={isMerchant ? summary.charges : summary.commissions} />}
            icon={<Icon.Chart width={18} height={18} />}
            tone="violet"
            footnote={`${filteredTxns.length} matching transactions`}
          />
        )}
      </div>

      {tab === "overview" ? (
        <div className="space-y-4">
          {/* Daily Cashflow + Kind Breakdown */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader
                title="Daily cashflow"
                subtitle="Credits (+) vs Debits (−) across recent active days"
              />
              {dailySeries.length === 0 ? (
                <p className="p-5 text-[13px] text-slate-500">
                  No transactions in this period.
                </p>
              ) : (
                <div className="space-y-3 p-4">
                  {dailySeries.map((d) => {
                    const cPct = Math.round((d.credit / maxDailyVal) * 100);
                    const dPct = Math.round((d.debit / maxDailyVal) * 100);
                    return (
                      <div key={d.day} className="space-y-1">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="font-medium text-slate-700">
                            {formatDate(d.day)}{" "}
                            <span className="text-slate-400">· {d.count} txns</span>
                          </span>
                          <span className="tnum flex items-center gap-3 text-[11.5px]">
                            <span className="font-medium text-emerald-700">
                              +<Money amount={d.credit} />
                            </span>
                            <span className="font-medium text-amber-700">
                              −<Money amount={d.debit} />
                            </span>
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <div className="h-2 overflow-hidden rounded-full bg-sunken">
                            <div
                              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                              style={{ width: `${d.credit ? Math.max(4, cPct) : 0}%` }}
                            />
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-sunken">
                            <div
                              className="h-full rounded-full bg-amber-500 transition-all duration-500"
                              style={{ width: `${d.debit ? Math.max(4, dPct) : 0}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader
                title="By transaction kind"
                subtitle="Volume distribution in selected period"
              />
              {kindBreakdown.length === 0 ? (
                <p className="p-5 text-[13px] text-slate-500">No entries yet.</p>
              ) : (
                <ul className="divide-y divide-line-soft">
                  {kindBreakdown.map((k) => (
                    <li
                      key={k.kind}
                      className="flex items-center justify-between px-4 py-3 text-[13px]"
                    >
                      <div>
                        <p className="font-medium text-slate-800">
                          {KIND_LABELS[k.kind] ?? k.kind}
                        </p>
                        <p className="text-[11.5px] text-slate-400">
                          {k.count} {k.count === 1 ? "entry" : "entries"}
                        </p>
                      </div>
                      <span className="tnum font-semibold text-slate-900">
                        <Money amount={k.volume} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          {/* Admin-only Role Balances & Accounts */}
          {isAdminView && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
              <Card className="lg:col-span-3">
                <CardHeader title="Balance held by role" subtitle="Live from gateway" />
                <div className="space-y-3.5 p-4">
                  {loadingUsers ? (
                    Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)
                  ) : (
                    byRole.map((b) => {
                      const s = roleStyle(b.role);
                      const pct = Math.round((Math.abs(b.balance) / maxBal) * 100);
                      return (
                        <div key={b.role}>
                          <div className="mb-1.5 flex items-center justify-between text-[12.5px]">
                            <span className="flex items-center gap-2 font-medium text-slate-700">
                              <span className={cn("h-2 w-2 rounded-full", s.dot)} />
                              {s.label} <span className="text-slate-400">· {b.count}</span>
                            </span>
                            <span className={cn("tnum font-medium", b.balance < 0 ? "text-rose-600" : "text-slate-700")}>
                              <Money amount={b.balance} />
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-sunken">
                            <div
                              className={cn("h-full rounded-full transition-all duration-700", b.balance < 0 ? "bg-rose-400" : s.avatar)}
                              style={{ width: `${Math.max(pct, b.balance ? 4 : 0)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </Card>

              <Card className="lg:col-span-2">
                <CardHeader title="Accounts by role" subtitle="Live from gateway" />
                <div className="grid grid-cols-2 gap-px bg-line-soft">
                  {ROLES.map((r) => {
                    const s = roleStyle(r);
                    const count = users.filter((u) => u.role === r).length;
                    return (
                      <div key={r} className="bg-white p-4">
                        <span className="flex items-center gap-2 text-[12.5px] font-medium text-slate-600">
                          <span className={cn("h-2 w-2 rounded-full", s.dot)} />
                          {s.label}
                        </span>
                        <p className="tnum mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-slate-900">
                          {loadingUsers ? "—" : count}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          )}

          {/* MFS Operator & Type Breakdown */}
          <Card>
            <CardHeader
              title={
                isAdminView
                  ? "Admin profit & volume by MFS operator & type"
                  : "Activity by MFS operator & type"
              }
              subtitle="Filtered breakdown across bKash, Nagad, Rocket and manual entries"
            />
            {loadingTxns ? (
              <div className="space-y-2.5 p-4">
                {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
              </div>
            ) : operatorBreakdown.length === 0 ? (
              <p className="p-5 text-[13px] text-slate-500">
                No matching transactions in this period.
              </p>
            ) : (
              <div className="h-scroll overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                      <th className="px-4 py-2.5">Operator</th>
                      <th className="px-3 py-2.5 text-right">Txns</th>
                      <th className="px-3 py-2.5 text-right">Volume</th>
                      <th className="px-3 py-2.5 text-right">Charges</th>
                      <th className="px-3 py-2.5 text-right">Commissions</th>
                      {isAdminView && (
                        <th className="px-4 py-2.5 text-right">Admin Profit</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {operatorBreakdown.map((row, idx) => (
                      <tr key={`${row.provider}-${row.mfs_type}-${idx}`} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <span className="font-medium capitalize text-slate-900">{row.provider}</span>
                          <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600">
                            {row.mfs_type === "standard" ? "Standard" : mfsTypeLabel(row.mfs_type)}
                          </span>
                        </td>
                        <td className="tnum px-3 py-3 text-right text-[13px] text-slate-600">{row.count}</td>
                        <td className="tnum px-3 py-3 text-right text-[13px] font-medium text-slate-800"><Money amount={row.volume} /></td>
                        <td className="tnum px-3 py-3 text-right text-[13px] text-slate-700"><Money amount={row.charges} /></td>
                        <td className="tnum px-3 py-3 text-right text-[13px] text-amber-700"><Money amount={row.commissions} /></td>
                        {isAdminView && (
                          <td className="tnum px-4 py-3 text-right font-semibold text-emerald-700">
                            <Money amount={row.profit} />
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : tab === "agents" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Agents (Active / Offline)"
              value={`${agentReportTotals.active} / ${agentReportRows.length}`}
              icon={<Icon.Users width={16} height={16} />}
              tone="violet"
              footnote={`${agentReportTotals.active} active · ${agentReportTotals.offline} offline`}
            />
            <StatCard
              label="Total Agent Volume"
              value={<Money amount={agentReportTotals.totalVolume} />}
              icon={<Icon.Trend width={16} height={16} />}
              tone="brand"
              footnote="Deposits + Withdrawals"
            />
            <StatCard
              label="Settlement Volume"
              value={<Money amount={agentReportTotals.settlementVolume} />}
              icon={<Icon.Receipt width={16} height={16} />}
              tone="sky"
              footnote="Completed settlements"
            />
            <StatCard
              label={isPartner ? "Commission (Agent / Est. Margin)" : "Agent Commission"}
              value={<Money amount={agentReportTotals.agentCommission} />}
              icon={<Icon.Card width={16} height={16} />}
              tone="emerald"
              footnote={
                isPartner
                  ? `Partner est. margin: ৳${agentReportTotals.partnerMargin.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                  : "Across filtered transactions"
              }
            />
          </div>

          <Card>
            <CardHeader
              title="Agent-wise Commission & Settlement Report"
              subtitle="Volume, settlement totals, and commission per agent for the selected filters"
              action={
                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={agentReportRows.length === 0}
                    icon={<Icon.ArrowDown width={14} height={14} />}
                    onClick={exportAgentCsv}
                  >
                    CSV
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={agentReportRows.length === 0}
                    icon={<Icon.ArrowDown width={14} height={14} />}
                    onClick={exportAgentExcel}
                  >
                    Excel (.xls)
                  </Button>
                </div>
              }
            />
            {loadingUsers || loadingTxns ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : agentReportRows.length === 0 ? (
              <EmptyState
                icon={<Icon.Users width={20} height={20} />}
                title="No agents found"
                body="No agents matched your current search or filter criteria."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="border-y border-line-soft bg-slate-50/70 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Agent</th>
                      <th className="px-3 py-2.5">Status</th>
                      {isAdminView && <th className="px-3 py-2.5">Partner</th>}
                      <th className="px-3 py-2.5 text-right">Balance</th>
                      <th className="px-3 py-2.5 text-right">Txns</th>
                      <th className="px-3 py-2.5 text-right">Deposits</th>
                      <th className="px-3 py-2.5 text-right">Withdrawals</th>
                      <th className="px-3 py-2.5 text-right">Settlements</th>
                      <th className="px-3 py-2.5 text-right">Agent Comm.</th>
                      {isPartner && <th className="px-4 py-2.5 text-right">Partner Margin</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {agentReportRows.map((r) => (
                      <tr key={r.agent.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={r.agent.name} size="xs" color="bg-emerald-600" />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-900">{r.agent.name}</p>
                              <p className="truncate text-[11px] text-slate-500">{r.agent.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge
                            className={
                              r.agent.is_active
                                ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15"
                                : "bg-slate-100 text-slate-600 ring-slate-500/15"
                            }
                            dot={r.agent.is_active ? "bg-emerald-500" : "bg-slate-400"}
                          >
                            {r.agent.is_active ? "Active" : "Offline"}
                          </Badge>
                        </td>
                        {isAdminView && (
                          <td className="px-3 py-2.5 text-slate-600">
                            {r.agent.partner_name || "—"}
                          </td>
                        )}
                        <td className="tnum px-3 py-2.5 text-right font-medium text-slate-800">
                          <Money amount={r.agent.balance} />
                        </td>
                        <td className="tnum px-3 py-2.5 text-right text-slate-600">{r.txnCount}</td>
                        <td className="tnum px-3 py-2.5 text-right text-emerald-700">
                          <Money amount={r.depositVolume} />
                        </td>
                        <td className="tnum px-3 py-2.5 text-right text-amber-700">
                          <Money amount={r.withdrawVolume} />
                        </td>
                        <td className="tnum px-3 py-2.5 text-right text-slate-700">
                          <Money amount={r.settlementVolume} />
                          <span className="ml-1 text-[11px] text-slate-400">({r.settlementCount})</span>
                        </td>
                        <td className="tnum px-3 py-2.5 text-right font-semibold text-emerald-700">
                          <Money amount={r.agentCommission} />
                        </td>
                        {isPartner && (
                          <td className="tnum px-4 py-2.5 text-right font-semibold text-brand-700">
                            <Money amount={r.partnerEstMargin} />
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : tab === "balances" ? (
        (() => {
          const lastSettlement = allTxns.find((t) => t.status === "completed") ?? null;

          if (!isAdminView && user) {
            const ownCredit = allTxns
              .filter((t) => t.status === "completed" && t.type === "credit")
              .reduce((s, t) => s + t.amount, 0);
            const ownDebit = allTxns
              .filter((t) => t.status === "completed" && t.type === "debit")
              .reduce((s, t) => s + t.amount, 0);
            const ownCharges = allTxns
              .filter((t) => t.status === "completed")
              .reduce((s, t) => s + (t.charge_amount ?? 0), 0);
            const ownComm = allTxns
              .filter((t) => t.status === "completed")
              .reduce((s, t) => s + (t.commission_amount ?? 0), 0);
            const ownAvail = (user.balance ?? 0) + (user.credit_limit ?? 0);

            return (
              <Card className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line-soft pb-4">
                  <div>
                    <h3 className="text-[14.5px] font-semibold text-slate-900">
                      My Balance &amp; Settlement Summary
                    </h3>
                    <p className="mt-0.5 text-[12px] text-slate-500">
                      {user.name} · {roleStyle(user.role).label}
                    </p>
                  </div>
                  <div className="rounded-lg border border-line bg-sunken/40 px-3 py-1.5 text-right">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                      Last Settlement
                    </p>
                    {lastSettlement ? (
                      <p className="text-[12px] font-medium text-slate-800">
                        <span className="font-mono font-semibold">{lastSettlement.reference}</span> ·{" "}
                        <Money amount={lastSettlement.amount} /> · {formatDateTime(lastSettlement.settled_at || lastSettlement.created_at)}
                      </p>
                    ) : (
                      <p className="text-[12px] text-slate-400">No settlements yet</p>
                    )}
                  </div>
                </div>

                <div className="mt-4 divide-y divide-line-soft rounded-xl border border-line bg-sunken/25 text-[13px]">
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-slate-600">Total Credited (Inflow)</span>
                    <span className="font-mono font-semibold text-emerald-700">
                      + <Money amount={ownCredit} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-slate-600">Total Debited (Outflow)</span>
                    <span className="font-mono font-semibold text-amber-700">
                      − <Money amount={ownDebit} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-slate-600">Charges Paid</span>
                    <span className="font-mono font-medium text-rose-600">
                      − <Money amount={ownCharges} />
                    </span>
                  </div>
                  {ownComm > 0 && (
                    <div className="flex items-center justify-between px-4 py-2.5">
                      <span className="text-slate-600">Commission Earned</span>
                      <span className="font-mono font-medium text-emerald-700">
                        + <Money amount={ownComm} />
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between bg-white px-4 py-2.5 font-semibold">
                    <span className="text-slate-900">Net Current Balance</span>
                    <span className={cn("font-mono", user.balance < 0 ? "text-rose-600" : "text-slate-900")}>
                      = <Money amount={user.balance} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-slate-600">Credit Limit Allowance</span>
                    <span className="font-mono font-medium text-slate-700">
                      + <Money amount={user.credit_limit} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between bg-emerald-50/60 px-4 py-2.5 font-semibold">
                    <span className="text-emerald-900">Available (Balance + Limit)</span>
                    <span className="font-mono text-emerald-700">
                      = <Money amount={ownAvail} />
                    </span>
                  </div>
                </div>
              </Card>
            );
          }

          const q = query.trim().toLowerCase();
          const perUserFlow = new Map<number, { credit: number; debit: number; profit: number }>();
          for (const t of allTxns) {
            if (t.status !== "completed") continue;
            const cur = perUserFlow.get(t.user_id) ?? { credit: 0, debit: 0, profit: 0 };
            if (t.type === "credit") cur.credit += t.amount;
            else cur.debit += t.amount;
            cur.profit += t.admin_profit ?? 0;
            perUserFlow.set(t.user_id, cur);
          }

          const roleStats = ROLES.map((r) => {
            const list = users.filter((u) => u.role === r);
            return {
              role: r,
              count: list.length,
              active: list.filter((u) => u.is_active).length,
              balance: list.reduce((s, u) => s + (u.balance ?? 0), 0),
              held: list.reduce((s, u) => s + (u.held ?? 0), 0),
              creditLimit: list.reduce((s, u) => s + (u.credit_limit ?? 0), 0),
            };
          });

          const filteredUsers = users.filter((u) => {
            if (accountF && String(u.id) !== accountF) return false;
            if (balanceRoleF && u.role !== balanceRoleF) return false;
            if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
            return true;
          });

          const totals = filteredUsers.reduce(
            (acc, u) => {
              const fl = perUserFlow.get(u.id) ?? { credit: 0, debit: 0, profit: 0 };
              acc.balance += u.balance ?? 0;
              acc.held += u.held ?? 0;
              acc.creditLimit += u.credit_limit ?? 0;
              acc.available += (u.balance ?? 0) + (u.credit_limit ?? 0);
              acc.credit += fl.credit;
              acc.debit += fl.debit;
              acc.profit += fl.profit;
              return acc;
            },
            { balance: 0, held: 0, creditLimit: 0, available: 0, credit: 0, debit: 0, profit: 0 }
          );

          return (
            <div className="space-y-6">
              <Card className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line-soft pb-4">
                  <div>
                    <h3 className="text-[14.5px] font-semibold text-slate-900">
                      Overall Balance &amp; Settlement Summary
                    </h3>
                    <p className="mt-0.5 text-[12px] text-slate-500">
                      Combined totals across {filteredUsers.length} account{filteredUsers.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-line bg-sunken/40 px-3 py-1.5 text-right">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
                      Last Settlement
                    </p>
                    {lastSettlement ? (
                      <p className="text-[12px] font-medium text-slate-800">
                        <span className="font-mono font-semibold">{lastSettlement.reference}</span> ·{" "}
                        <Money amount={lastSettlement.amount} /> · {formatDateTime(lastSettlement.settled_at || lastSettlement.created_at)}
                      </p>
                    ) : (
                      <p className="text-[12px] text-slate-400">No settlements yet</p>
                    )}
                  </div>
                </div>

                <div className="mt-4 divide-y divide-line-soft rounded-xl border border-line bg-sunken/25 text-[13px]">
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-slate-600">Total Credited (Inflow)</span>
                    <span className="font-mono font-semibold text-emerald-700">
                      + <Money amount={totals.credit} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-slate-600">Total Debited (Outflow)</span>
                    <span className="font-mono font-semibold text-amber-700">
                      − <Money amount={totals.debit} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between bg-white px-4 py-2.5 font-semibold">
                    <span className="text-slate-900">Net Current Balance</span>
                    <span className={cn("font-mono", totals.balance < 0 ? "text-rose-600" : "text-slate-900")}>
                      = <Money amount={totals.balance} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-slate-600">Credit Limit Allowance</span>
                    <span className="font-mono font-medium text-slate-700">
                      + <Money amount={totals.creditLimit} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between bg-emerald-50/60 px-4 py-2.5 font-semibold">
                    <span className="text-emerald-900">Total Available (Balance + Limit)</span>
                    <span className="font-mono text-emerald-700">
                      = <Money amount={totals.available} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-2.5 font-semibold">
                    <span className="text-slate-700">Net Admin Profit (Charges − Commissions)</span>
                    <span className={cn("font-mono", totals.profit >= 0 ? "text-emerald-700" : "text-rose-600")}>
                      {totals.profit >= 0 ? "+" : "−"} <Money amount={Math.abs(totals.profit)} />
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line-soft pt-3">
                  {roleStats.map((rsItem) => {
                    const st = roleStyle(rsItem.role);
                    return (
                      <div
                        key={rsItem.role}
                        className="flex items-center gap-2 rounded-lg border border-line bg-sunken/30 px-2.5 py-1 text-[12px]"
                      >
                        <Badge className={st.badge} dot={st.dot}>
                          {st.label} ({rsItem.count})
                        </Badge>
                        <span className="font-mono font-semibold text-slate-800">
                          <Money amount={rsItem.balance} />
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Card>

              <Card>
                <CardHeader
                  title="Balance Summary"
                  subtitle="Click any user row to open their individual Ledger & Profit report"
                  action={
                    <Select
                      value={balanceRoleF}
                      onChange={(e) => setBalanceRoleF(e.target.value)}
                      className="h-8 w-36 text-[12.5px]"
                    >
                      <option value="">All roles</option>
                      <option value="merchant">Merchants</option>
                      <option value="partner">Partners</option>
                      <option value="agent">Agents</option>
                      <option value="admin">Admins</option>
                    </Select>
                  }
                />
                {loadingUsers ? (
                  <div className="space-y-3 p-5">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <Skeleton key={i} className="h-11 w-full" />
                    ))}
                  </div>
                ) : filteredUsers.length === 0 ? (
                  <p className="px-5 py-8 text-center text-[13px] text-slate-400">
                    No matching accounts.
                  </p>
                ) : (
                  <div className="h-scroll overflow-x-auto">
                    <table className="w-full min-w-[820px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-line-soft bg-sunken/40 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                          <th className="px-5 py-3">Account</th>
                          <th className="px-3 py-3 text-right">Balance</th>
                          <th className="px-3 py-3 text-right">Credit Limit</th>
                          <th className="px-3 py-3 text-right">Available</th>
                          <th className="px-3 py-3 text-right">Credited (+)</th>
                          <th className="px-3 py-3 text-right">Debited (−)</th>
                          <th className="px-5 py-3 text-right">Admin Profit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-soft text-[13px]">
                        {filteredUsers.map((u) => {
                          const st = roleStyle(u.role);
                          const fl = perUserFlow.get(u.id) ?? { credit: 0, debit: 0, profit: 0 };
                          const avail = (u.balance ?? 0) + (u.credit_limit ?? 0);
                          return (
                            <tr
                              key={u.id}
                              onClick={() => {
                                setAccountF(String(u.id));
                                setTab("ledger");
                              }}
                              className="cursor-pointer hover:bg-slate-50/70"
                            >
                              <td className="px-5 py-3">
                                <div className="flex items-center gap-2.5">
                                  <Avatar name={u.name} src={u.avatar_url} size="sm" color={st.avatar} />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="truncate font-medium text-slate-900">{u.name}</span>
                                      <Badge className={st.badge}>{st.label}</Badge>
                                    </div>
                                    <p className="truncate text-[11.5px] text-slate-400">{u.email}</p>
                                  </div>
                                </div>
                              </td>
                              <td className={cn("tnum px-3 py-3 text-right font-semibold", u.balance < 0 ? "text-rose-600" : "text-slate-900")}>
                                <Money amount={u.balance} />
                              </td>
                              <td className="tnum px-3 py-3 text-right text-slate-600">
                                <Money amount={u.credit_limit} />
                              </td>
                              <td className="tnum px-3 py-3 text-right font-medium text-emerald-700">
                                <Money amount={avail} />
                              </td>
                              <td className="tnum px-3 py-3 text-right text-emerald-700">
                                <Money amount={fl.credit} />
                              </td>
                              <td className="tnum px-3 py-3 text-right text-amber-700">
                                <Money amount={fl.debit} />
                              </td>
                              <td className={cn("tnum px-5 py-3 text-right font-semibold", fl.profit >= 0 ? "text-emerald-700" : "text-rose-600")}>
                                <Money amount={fl.profit} />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-line bg-sunken/40 text-[12.5px] font-semibold text-slate-900">
                          <td className="px-5 py-3">Total ({filteredUsers.length} accounts)</td>
                          <td className="tnum px-3 py-3 text-right"><Money amount={totals.balance} /></td>
                          <td className="tnum px-3 py-3 text-right"><Money amount={totals.creditLimit} /></td>
                          <td className="tnum px-3 py-3 text-right text-emerald-700"><Money amount={totals.available} /></td>
                          <td className="tnum px-3 py-3 text-right text-emerald-700"><Money amount={totals.credit} /></td>
                          <td className="tnum px-3 py-3 text-right text-amber-700"><Money amount={totals.debit} /></td>
                          <td className="tnum px-5 py-3 text-right text-emerald-700"><Money amount={totals.profit} /></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          );
        })()
      ) : (
        /* Full Running-Balance Ledger & Profit Statement */
        <Card>
          {selectedAccount && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft bg-brand-50/50 px-5 py-3">
              <div className="flex items-center gap-2.5">
                <Avatar
                  name={selectedAccount.name}
                  src={selectedAccount.avatar_url}
                  size="sm"
                  color={roleStyle(selectedAccount.role).avatar}
                />
                <div>
                  <p className="text-[13px] font-semibold text-slate-900">
                    {selectedAccount.name} · User Report
                  </p>
                  <p className="text-[11.5px] text-slate-500">
                    Current Balance: <strong className="font-mono text-slate-800"><Money amount={selectedAccount.balance} /></strong> ·{" "}
                    Charges: <span className="font-mono"><Money amount={summary.charges} /></span> ·{" "}
                    Commissions: <span className="font-mono"><Money amount={summary.commissions} /></span> ·{" "}
                    Net Admin Profit: <strong className="font-mono text-emerald-700"><Money amount={summary.adminProfit} /></strong>
                  </p>
                </div>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setAccountF("")}>
                Show all users
              </Button>
            </div>
          )}
          <CardHeader
            title={selectedAccount ? `${selectedAccount.name} · Ledger & Profit` : "Ledger & Profit statement"}
            subtitle="Detailed accounting view with debit, credit, fee, commission, profit, and running balance"
            action={
              <span className="text-[12px] font-medium text-slate-500">
                Net movement:{" "}
                <span
                  className={cn(
                    "tnum font-semibold",
                    summary.netFlow >= 0 ? "text-emerald-700" : "text-rose-600"
                  )}
                >
                  {summary.netFlow >= 0 ? "+" : "−"}
                  <Money amount={Math.abs(summary.netFlow)} />
                </span>
              </span>
            }
          />

          {loadingTxns ? (
            <div className="space-y-2.5 p-4">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-11 w-full" />)}
            </div>
          ) : pg.total === 0 ? (
            <EmptyState
              icon={<Icon.Receipt width={20} height={20} />}
              title="No ledger entries found"
              body="Try adjusting the date range or filters above."
              action={
                hasFilters ? (
                  <Button size="sm" onClick={resetFilters}>
                    Reset filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="h-scroll overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead className="bg-slate-50/95 backdrop-blur">
                  <tr className="border-b border-line-soft text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                    <th className="px-3 py-3">Date &amp; Ref</th>
                    <th className="px-2 py-3">Account</th>
                    <th className="px-2 py-3">Particulars</th>
                    <th className="px-2 py-3 text-right">Debit (−)</th>
                    <th className="px-2 py-3 text-right">Credit (+)</th>
                    <th className="px-2 py-3 text-right">Fee / Comm</th>
                    <th className="px-2 py-3 text-right">Balance</th>
                    <th className="px-3 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {pg.slice.map((t) => {
                    const s = roleStyle(t.user_role);
                    const st = STATUS_BADGE[t.status] ?? STATUS_BADGE.completed;
                    return (
                      <tr key={t.id} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <p className="tnum text-[12px] font-semibold text-slate-900">
                            {t.reference}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {formatDateTime(t.created_at)}
                          </p>
                        </td>
                        <td className="px-2 py-2.5">
                          <div className="flex max-w-[150px] items-center gap-2">
                            <Avatar name={t.user_name} size="xs" color={s.avatar} />
                            <div className="min-w-0">
                              <p className="truncate text-[12px] font-medium text-slate-900">
                                {t.user_name}
                              </p>
                              <p className="truncate text-[11px] text-slate-400">
                                {s.label}
                                {t.counterparty_name ? ` · vs ${t.counterparty_name}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-2.5">
                          <div className="flex items-center gap-1 text-[12px] font-medium text-slate-800 whitespace-nowrap">
                            <span>{KIND_LABELS[t.kind] ?? t.kind}</span>
                            <span className="capitalize text-[11px] text-slate-500">
                              · {t.mfs_provider || t.method}
                            </span>
                            {t.mfs_type && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                {mfsTypeLabel(t.mfs_type)}
                              </span>
                            )}
                          </div>
                          {(t.mfs_number || t.note) && (
                            <p className="mt-0.5 max-w-[150px] truncate text-[11px] text-slate-400">
                              {t.mfs_number ? `${t.mfs_number}${t.note ? ` · ${t.note}` : ""}` : t.note}
                            </p>
                          )}
                        </td>
                        <td className="tnum whitespace-nowrap px-2 py-2.5 text-right text-[12.5px] font-semibold text-amber-700">
                          {t.type === "debit" ? <Money amount={t.amount} /> : <span className="text-slate-300">—</span>}
                        </td>
                        <td className="tnum whitespace-nowrap px-2 py-2.5 text-right text-[12.5px] font-semibold text-emerald-700">
                          {t.type === "credit" ? <Money amount={t.amount} /> : <span className="text-slate-300">—</span>}
                        </td>
                        <td className="tnum whitespace-nowrap px-2 py-2.5 text-right text-[11px] text-slate-500">
                          {(t.charge_amount ?? 0) > 0 || (t.commission_amount ?? 0) > 0 ? (
                            <div className="flex flex-col items-end leading-tight">
                              {(t.charge_amount ?? 0) > 0 && <span>fee ৳{t.charge_amount}</span>}
                              {(t.commission_amount ?? 0) > 0 && (
                                <span className="text-emerald-700">comm ৳{t.commission_amount}</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="tnum whitespace-nowrap px-2 py-2.5 text-right">
                          <span className={cn("text-[12.5px] font-semibold", t.balance_after < 0 ? "text-rose-600" : "text-slate-900")}>
                            <Money amount={t.balance_after} />
                          </span>
                          <p className="text-[10.5px] text-slate-400">
                            was <Money amount={t.balance_before ?? 0} />
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <Badge className={st.cls} dot={st.dot}>
                            {st.label}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-line bg-sunken/50 text-[12px] font-semibold text-slate-900">
                    <td colSpan={3} className="px-3 py-2.5">
                      Period totals ({filteredTxns.length} entries)
                    </td>
                    <td className="tnum whitespace-nowrap px-2 py-2.5 text-right text-amber-700">
                      <Money amount={summary.debited} />
                    </td>
                    <td className="tnum whitespace-nowrap px-2 py-2.5 text-right text-emerald-700">
                      <Money amount={summary.credited} />
                    </td>
                    <td className="tnum whitespace-nowrap px-2 py-2.5 text-right text-[11px] text-slate-600">
                      <div className="flex flex-col items-end leading-tight">
                        <span>fee ৳{summary.charges.toLocaleString()}</span>
                        <span className="text-emerald-700">comm ৳{summary.commissions.toLocaleString()}</span>
                      </div>
                    </td>
                    <td colSpan={2} className="tnum whitespace-nowrap px-3 py-2.5 text-right">
                      Net:{" "}
                      <span className={summary.netFlow >= 0 ? "text-emerald-700" : "text-rose-600"}>
                        {summary.netFlow >= 0 ? "+" : "−"}
                        <Money amount={Math.abs(summary.netFlow)} />
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          <Pagination {...pg} onChange={pg.setPage} unit="entries" />
        </Card>
      )}
    </>
  );
}
