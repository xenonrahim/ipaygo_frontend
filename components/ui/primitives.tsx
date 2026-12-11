"use client";

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { cn, initials } from "@/lib/cn";
import { Icon } from "./Icons";

/* ----------------------------------------------------------- Card */

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-line bg-surface shadow-card",
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 border-b border-line-soft px-5 py-4",
        className
      )}
    >
      <div className="min-w-0">
        <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-slate-900">
          {title}
        </h3>
        {subtitle && (
          <p className="mt-0.5 text-[13px] leading-5 text-slate-500">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/* --------------------------------------------------------- Button */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "subtle";
  size?: "sm" | "md";
  icon?: ReactNode;
  loading?: boolean;
};

const BTN_VARIANT: Record<string, string> = {
  primary:
    "bg-brand-600 text-white shadow-[0_1px_2px_rgba(16,24,40,.08)] hover:bg-brand-700 active:bg-brand-800",
  secondary:
    "bg-white text-slate-700 border border-line hover:bg-slate-50 hover:text-slate-900 active:bg-slate-100",
  subtle:
    "bg-slate-100 text-slate-700 hover:bg-slate-200 active:bg-slate-300",
  ghost: "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
  danger:
    "bg-white text-rose-600 border border-rose-200 hover:bg-rose-50 active:bg-rose-100",
};

export function Button({
  variant = "secondary",
  size = "md",
  icon,
  loading,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-all duration-150",
        "disabled:cursor-not-allowed disabled:opacity-55",
        "not-disabled:cursor-pointer",
        size === "sm" ? "h-8 px-2.5 text-[12.5px]" : "h-9.5 px-3.5 text-[13.5px]",
        BTN_VARIANT[variant],
        className
      )}
    >
      {loading ? (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-[1.75px] border-current border-t-transparent" />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}

/* ---------------------------------------------------------- Input */

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between">
        <span className="text-[12.5px] font-medium text-slate-700">{label}</span>
        {hint && <span className="text-[11.5px] text-slate-400">{hint}</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-[12px] text-rose-600">{error}</span>}
    </label>
  );
}

const CONTROL =
  "w-full rounded-lg border border-line bg-white px-3 text-[13.5px] text-slate-900 " +
  "placeholder:text-slate-400 transition-all duration-150 " +
  "hover:border-slate-300 focus:border-brand-500 focus:outline-none focus:shadow-ring " +
  "disabled:bg-slate-50 disabled:text-slate-400";

export function Input({
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cn(CONTROL, "h-9.5", className)} />;
}

export function Select({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        {...rest}
        className={cn(
          CONTROL,
          "h-9.5 cursor-pointer appearance-none pr-8",
          className
        )}
      >
        {children}
      </select>
      <svg
        viewBox="0 0 24 24"
        className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m6 9.5 6 6 6-6" />
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------- Badge */

export function Badge({
  children,
  className,
  dot,
}: {
  children: ReactNode;
  className?: string;
  dot?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset",
        className ?? "bg-slate-100 text-slate-700 ring-slate-600/15"
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dot)} />}
      {children}
    </span>
  );
}

/* --------------------------------------------------------- Avatar */

export function Avatar({
  name,
  className,
  color = "bg-brand-600",
  size = "md",
}: {
  name: string;
  className?: string;
  color?: string;
  size?: "xs" | "sm" | "md" | "lg";
}) {
  const sizes = {
    xs: "h-6 w-6 text-[10px]",
    sm: "h-8 w-8 text-[11.5px]",
    md: "h-9.5 w-9.5 text-[13px]",
    lg: "h-12 w-12 text-[15px]",
  };
  return (
    <span
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold tracking-wide text-white",
        sizes[size],
        color,
        className
      )}
    >
      {initials(name)}
    </span>
  );
}

/* ------------------------------------------------------- Feedback */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-md", className)} />;
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
          {icon}
        </div>
      )}
      <p className="text-[14px] font-medium text-slate-800">{title}</p>
      {body && (
        <p className="mt-1 max-w-xs text-[13px] leading-5 text-slate-500">{body}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ------------------------------------------------------ Stat card */

export function StatCard({
  label,
  value,
  icon,
  tone = "brand",
  footnote,
}: {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  tone?: "brand" | "violet" | "sky" | "emerald" | "amber";
  footnote?: ReactNode;
}) {
  const tones: Record<string, string> = {
    brand: "bg-brand-50 text-brand-600",
    violet: "bg-violet-50 text-violet-600",
    sky: "bg-sky-50 text-sky-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
  };
  return (
    <Card className="p-5 transition-shadow duration-200 hover:shadow-pop">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12.5px] font-medium text-slate-500">{label}</p>
          <p className="tnum mt-1.5 text-[26px] font-semibold leading-none tracking-[-0.02em] text-slate-900">
            {value}
          </p>
        </div>
        <span
          className={cn(
            "flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-xl",
            tones[tone]
          )}
        >
          {icon}
        </span>
      </div>
      {footnote && (
        <p className="mt-3 text-[12px] text-slate-400">{footnote}</p>
      )}
    </Card>
  );
}

/* ------------------------------------------------------ Page head */

export function PageHeader({
  title,
  description,
  action,
  back,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  back?: { label: string; onClick: () => void };
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        {back && (
          <button
            type="button"
            onClick={back.onClick}
            className="mb-1.5 inline-flex cursor-pointer items-center gap-1 text-[12.5px] font-medium text-slate-500 transition-colors hover:text-slate-900"
          >
            <Icon.ChevronRight width={14} height={14} className="rotate-180" />
            {back.label}
          </button>
        )}
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-slate-900">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-[13.5px] text-slate-500">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/* --------------------------------------------------------- Toggle */

export function Switch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200",
        checked ? "bg-brand-600" : "bg-slate-200",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
      )}
    >
      <span
        className={cn(
          "inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200",
          checked ? "translate-x-4.5" : "translate-x-0.5"
        )}
      />
    </button>
  );
}
