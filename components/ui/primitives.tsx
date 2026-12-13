"use client";

import {
  Children,
  isValidElement,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ChangeEvent,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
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
        "min-w-0 rounded-xl border border-line bg-surface shadow-card",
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
        "flex flex-wrap items-start justify-between gap-x-3 gap-y-2 border-b border-line-soft px-3.5 py-2.5",
        className
      )}
    >
      <div className="min-w-0">
        <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-slate-900">
          {title}
        </h3>
        {subtitle && (
          <p className="mt-0.5 text-[11.5px] leading-4 text-slate-500">{subtitle}</p>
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
  required,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between">
        <span className="text-[12.5px] font-medium text-slate-700">
          {label}
          {required && (
            <span className="ml-0.5 text-rose-500" aria-hidden="true">
              *
            </span>
          )}
        </span>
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

interface ParsedOption {
  value: string;
  label: string;
  disabled?: boolean;
  group?: string;
}

function extractText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return "";
}

function parseSelectOptions(children: ReactNode, group?: string): ParsedOption[] {
  const result: ParsedOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === "option") {
      const el = child as ReactElement<{
        value?: string | number;
        disabled?: boolean;
        children?: ReactNode;
      }>;
      const label = extractText(el.props.children).trim();
      const value =
        el.props.value !== undefined ? String(el.props.value) : label;
      result.push({
        value,
        label: label || value,
        disabled: el.props.disabled,
        group,
      });
    } else if (child.type === "optgroup") {
      const el = child as ReactElement<{ label?: string; children?: ReactNode }>;
      result.push(...parseSelectOptions(el.props.children, el.props.label));
    } else if (
      isValidElement<{ children?: ReactNode }>(child) &&
      child.props.children
    ) {
      result.push(...parseSelectOptions(child.props.children, group));
    }
  });
  return result;
}

export function Select({
  className,
  children,
  value,
  defaultValue,
  onChange,
  disabled,
  name,
  id,
  "aria-label": ariaLabel,
}: SelectHTMLAttributes<HTMLSelectElement>) {
  const options = useMemo(() => parseSelectOptions(children), [children]);
  const [internalVal, setInternalVal] = useState<string>(() =>
    defaultValue !== undefined ? String(defaultValue) : options[0]?.value ?? ""
  );
  const currentValue = value !== undefined ? String(value) : internalVal;

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [dropUp, setDropUp] = useState(false);
  const [alignRight, setAlignRight] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.group && o.group.toLowerCase().includes(q))
    );
  }, [options, search]);

  const selectedOption =
    options.find((o) => o.value === currentValue) ?? options[0] ?? null;

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      setDropUp(window.innerHeight - rect.bottom < 260 && rect.top > 260);
      setAlignRight(window.innerWidth - rect.left < 240 && rect.right > 240);
      setSearch("");
      const idx = options.findIndex((o) => o.value === currentValue);
      setHighlightIdx(idx >= 0 ? idx : 0);
      setOpen(true);
      requestAnimationFrame(() => searchInputRef.current?.focus());
    } else {
      setOpen(false);
    }
  };

  const commit = (opt: ParsedOption) => {
    if (opt.disabled) return;
    if (value === undefined) setInternalVal(opt.value);
    if (onChange) {
      const syntheticEvent = {
        target: { value: opt.value, name: name ?? "" },
        currentTarget: { value: opt.value, name: name ?? "" },
      } as unknown as ChangeEvent<HTMLSelectElement>;
      onChange(syntheticEvent);
    }
    setOpen(false);
    setSearch("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleOpen();
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const picked = filtered[highlightIdx];
      if (picked) commit(picked);
    }
  };

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        id={id}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={(e) => {
          e.preventDefault();
          toggleOpen();
        }}
        onKeyDown={handleKeyDown}
        className={cn(
          CONTROL,
          "flex h-9.5 cursor-pointer items-center justify-between gap-2 pr-2.5 text-left",
          open && "border-brand-500 shadow-ring"
        )}
      >
        <span className="truncate">
          {selectedOption ? selectedOption.label : "Select…"}
        </span>
        <svg
          viewBox="0 0 24 24"
          className={cn(
            "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150",
            open && "rotate-180 text-brand-600"
          )}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9.5 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          className={cn(
            "absolute z-50 min-w-[180px] max-w-[calc(100vw-2rem)] w-full overflow-hidden rounded-xl border border-line bg-white shadow-pop",
            dropUp ? "bottom-full mb-1.5" : "top-full mt-1.5",
            alignRight ? "right-0" : "left-0"
          )}
        >
          <div className="border-b border-line-soft p-2">
            <div className="relative">
              <Icon.Search
                width={14}
                height={14}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setHighlightIdx(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Search…"
                className="h-8 w-full rounded-lg border border-line bg-slate-50/70 pl-8 pr-7 text-[12.5px] text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setHighlightIdx(0);
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700"
                >
                  <Icon.X width={13} height={13} />
                </button>
              )}
            </div>
          </div>

          <ul role="listbox" className="max-h-56 overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <li className="px-3 py-4 text-center text-[12.5px] text-slate-400">
                No matching options
              </li>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === currentValue;
                const isHighlighted = idx === highlightIdx;
                const prevGroup = idx > 0 ? filtered[idx - 1]?.group : undefined;
                const showGroup = opt.group && opt.group !== prevGroup;

                return (
                  <li key={`${opt.value}-${idx}`}>
                    {showGroup && (
                      <div className="px-2.5 pb-1 pt-2 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                        {opt.group}
                      </div>
                    )}
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setHighlightIdx(idx)}
                      onClick={(e) => {
                        e.preventDefault();
                        commit(opt);
                      }}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors",
                        opt.disabled && "cursor-not-allowed opacity-45",
                        isSelected
                          ? "bg-brand-50 font-medium text-brand-700"
                          : isHighlighted
                          ? "bg-slate-100 text-slate-900"
                          : "text-slate-700 hover:bg-slate-50"
                      )}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && (
                        <Icon.Check
                          width={14}
                          height={14}
                          className="shrink-0 text-brand-600"
                        />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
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
  src,
  className,
  color = "bg-brand-600",
  size = "md",
}: {
  name: string;
  src?: string | null;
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
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        className={cn(
          "inline-block shrink-0 rounded-full border border-line object-cover",
          sizes[size],
          className
        )}
      />
    );
  }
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
    <div className="flex flex-col items-center justify-center px-6 py-9 text-center">
      {icon && (
        <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
          {icon}
        </div>
      )}
      <p className="text-[13.5px] font-medium text-slate-800">{title}</p>
      {body && (
        <p className="mt-1 max-w-xs text-[12.5px] leading-[1.45] text-slate-500">{body}</p>
      )}
      {action && <div className="mt-3">{action}</div>}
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
    <Card className="px-3 py-2.5 transition-shadow duration-200 hover:shadow-pop">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[11.5px] font-medium text-slate-500">{label}</p>
        <span
          className={cn(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-md",
            tones[tone]
          )}
        >
          {icon}
        </span>
      </div>
      <p className="tnum mt-0.5 text-[17px] font-semibold leading-tight tracking-[-0.02em] text-slate-900">
        {value}
      </p>
      {footnote && (
        <p className="mt-0.5 truncate text-[11px] text-slate-400">{footnote}</p>
      )}
    </Card>
  );
}

/* ------------------------------------------------------ Page head */

export function PageHeader({
  title,
  description,
  icon,
  action,
  back,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  back?: { label: string; onClick: () => void };
}) {
  return (
    <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        {back && (
          <button
            type="button"
            onClick={back.onClick}
            className="mb-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1 text-[12px] font-medium text-slate-600 shadow-xs transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
          >
            <Icon.ChevronRight width={13} height={13} className="rotate-180 text-slate-400" />
            {back.label}
          </button>
        )}
        <div className="flex min-w-0 items-center gap-2.5">
          {icon && (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-inset ring-brand-200/70">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <h1 className="text-[17px] font-semibold tracking-[-0.02em] text-slate-900">
              {title}
            </h1>
            {description && (
              <p className="mt-0.5 text-[12.5px] text-slate-500">{description}</p>
            )}
          </div>
        </div>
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
