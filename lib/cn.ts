export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function timeAgo(iso: string | number) {
  const then = typeof iso === "number" ? iso : new Date(iso).getTime();
  const secs = Math.max(1, Math.floor((Date.now() - then) / 1000));
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(then).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Role → consistent accent used for badges, avatars and charts. */
export const ROLE_STYLE: Record<
  string,
  { label: string; badge: string; dot: string; avatar: string; soft: string }
> = {
  admin: {
    label: "Admin",
    badge: "bg-violet-50 text-violet-700 ring-violet-600/15",
    dot: "bg-violet-500",
    avatar: "bg-violet-600",
    soft: "bg-violet-50 text-violet-700",
  },
  merchant: {
    label: "Merchant",
    badge: "bg-amber-50 text-amber-700 ring-amber-600/15",
    dot: "bg-amber-500",
    avatar: "bg-amber-600",
    soft: "bg-amber-50 text-amber-700",
  },
  partner: {
    label: "Partner",
    badge: "bg-sky-50 text-sky-700 ring-sky-600/15",
    dot: "bg-sky-500",
    avatar: "bg-sky-600",
    soft: "bg-sky-50 text-sky-700",
  },
  agent: {
    label: "Agent",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
    dot: "bg-emerald-500",
    avatar: "bg-emerald-600",
    soft: "bg-emerald-50 text-emerald-700",
  },
};

export function roleStyle(role: string) {
  return (
    ROLE_STYLE[role] ?? {
      label: role,
      badge: "bg-slate-100 text-slate-700 ring-slate-600/15",
      dot: "bg-slate-400",
      avatar: "bg-slate-600",
      soft: "bg-slate-100 text-slate-700",
    }
  );
}

/** Human label + group for a permission string like "users:create". */
export function describePermission(name: string) {
  const [group, action] = name.split(":");
  return { group: group ?? name, action: action ?? "" };
}
