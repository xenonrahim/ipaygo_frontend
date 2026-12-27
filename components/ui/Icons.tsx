import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

function Base({ children, ...p }: P & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      width={18}
      height={18}
      {...p}
    >
      {children}
    </svg>
  );
}

export const Icon = {
  Telegram: (p: P) => (
    <Base {...p} fill="currentColor" stroke="none">
      <path d="M21.4 3.3 2.9 10.5c-1.2.5-1.2 1.2-.2 1.5l4.7 1.5 1.8 5.6c.2.6.4.8.8.8s.6-.2.9-.5l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l3.1-14.7c.3-1.3-.5-1.9-1.3-1.9ZM8.6 13.1l9.4-5.9c.4-.3.8-.1.5.2l-7.7 7-.3 3.2-1.9-4.5Z" />
    </Base>
  ),
  Grid: (p: P) => (
    <Base {...p}>
      <rect x="3" y="3" width="7" height="7" rx="2" />
      <rect x="14" y="3" width="7" height="7" rx="2" />
      <rect x="3" y="14" width="7" height="7" rx="2" />
      <rect x="14" y="14" width="7" height="7" rx="2" />
    </Base>
  ),
  Users: (p: P) => (
    <Base {...p}>
      <path d="M16 20v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V20" />
      <circle cx="9" cy="7" r="3.25" />
      <path d="M22 20v-1.5a4 4 0 0 0-3-3.87" />
      <path d="M16.5 4.06a3.25 3.25 0 0 1 0 5.88" />
    </Base>
  ),
  User: (p: P) => (
    <Base {...p}>
      <path d="M19 20v-1.5a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4V20" />
      <circle cx="12" cy="7.5" r="3.5" />
    </Base>
  ),
  Hierarchy: (p: P) => (
    <Base {...p}>
      <rect x="9" y="2.5" width="6" height="5" rx="1.6" />
      <rect x="2.5" y="16.5" width="6" height="5" rx="1.6" />
      <rect x="15.5" y="16.5" width="6" height="5" rx="1.6" />
      <path d="M12 7.5v4M5.5 16.5v-2.5a1.5 1.5 0 0 1 1.5-1.5h10a1.5 1.5 0 0 1 1.5 1.5v2.5" />
    </Base>
  ),
  Shield: (p: P) => (
    <Base {...p}>
      <path d="M12 2.8 20 6v5.4c0 4.7-3.2 8.4-8 9.8-4.8-1.4-8-5.1-8-9.8V6l8-3.2Z" />
      <path d="m9 12 2.2 2.2L15.5 10" />
    </Base>
  ),
  Receipt: (p: P) => (
    <Base {...p}>
      <path d="M5 3.5h14v17l-2.3-1.6-2.4 1.6-2.3-1.6-2.4 1.6L7.3 19 5 20.5v-17Z" />
      <path d="M9 8.5h6M9 12.5h6" />
    </Base>
  ),
  Store: (p: P) => (
    <Base {...p}>
      <path d="M4 9.5V20h16V9.5" />
      <path d="M3 9.5 4.8 4h14.4L21 9.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z" />
      <path d="M10 20v-5h4v5" />
    </Base>
  ),
  Settings: (p: P) => (
    <Base {...p}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 14.5a1.6 1.6 0 0 0 .32 1.77l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.6 1.6 0 0 0-1.77-.32 1.6 1.6 0 0 0-1 1.46V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1.05-1.46 1.6 1.6 0 0 0-1.77.32l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.6 1.6 0 0 0 .32-1.77 1.6 1.6 0 0 0-1.46-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.46-1.05 1.6 1.6 0 0 0-.32-1.77l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.6 1.6 0 0 0 1.77.32H9a1.6 1.6 0 0 0 1-1.46V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.46 1.6 1.6 0 0 0 1.77-.32l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.6 1.6 0 0 0-.32 1.77V9a1.6 1.6 0 0 0 1.46 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.46 1Z" />
    </Base>
  ),
  Bell: (p: P) => (
    <Base {...p}>
      <path d="M18 8.5a6 6 0 1 0-12 0c0 6-2 7.5-2 7.5h16s-2-1.5-2-7.5Z" />
      <path d="M13.7 19.5a2 2 0 0 1-3.4 0" />
    </Base>
  ),
  Search: (p: P) => (
    <Base {...p}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.2-3.2" />
    </Base>
  ),
  Plus: (p: P) => (
    <Base {...p}>
      <path d="M12 5v14M5 12h14" />
    </Base>
  ),
  Check: (p: P) => (
    <Base {...p}>
      <path d="m4.5 12.5 5 5 10-11" />
    </Base>
  ),
  X: (p: P) => (
    <Base {...p}>
      <path d="M18 6 6 18M6 6l12 12" />
    </Base>
  ),
  ChevronDown: (p: P) => (
    <Base {...p}>
      <path d="m6 9.5 6 6 6-6" />
    </Base>
  ),
  ChevronRight: (p: P) => (
    <Base {...p}>
      <path d="m9.5 6 6 6-6 6" />
    </Base>
  ),
  Logout: (p: P) => (
    <Base {...p}>
      <path d="M15 17v1.5a2.5 2.5 0 0 1-2.5 2.5h-6A2.5 2.5 0 0 1 4 18.5v-13A2.5 2.5 0 0 1 6.5 3h6A2.5 2.5 0 0 1 15 5.5V7" />
      <path d="M10 12h11m0 0-3.2-3.2M21 12l-3.2 3.2" />
    </Base>
  ),
  Menu: (p: P) => (
    <Base {...p}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </Base>
  ),
  Mail: (p: P) => (
    <Base {...p}>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <path d="m3 7 8.2 5.6a1.5 1.5 0 0 0 1.6 0L21 7" />
    </Base>
  ),
  Lock: (p: P) => (
    <Base {...p}>
      <rect x="4" y="10" width="16" height="11" rx="2.5" />
      <path d="M8 10V7a4 4 0 1 1 8 0v3" />
    </Base>
  ),
  Spark: (p: P) => (
    <Base {...p}>
      <path d="M12 3v3.5M12 17.5V21M4.9 4.9l2.5 2.5M16.6 16.6l2.5 2.5M3 12h3.5M17.5 12H21M4.9 19.1l2.5-2.5M16.6 7.4l2.5-2.5" />
    </Base>
  ),
  Info: (p: P) => (
    <Base {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </Base>
  ),
  Alert: (p: P) => (
    <Base {...p}>
      <path d="M10.3 3.9 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9.5v4M12 17h.01" />
    </Base>
  ),
  Power: (p: P) => (
    <Base {...p}>
      <path d="M12 3v9" />
      <path d="M18.4 6.6a9 9 0 1 1-12.8 0" />
    </Base>
  ),
  Dot: (p: P) => (
    <Base {...p}>
      <circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" />
    </Base>
  ),
  Inbox: (p: P) => (
    <Base {...p}>
      <path d="M3 13h4.5l1.5 3h6l1.5-3H21" />
      <path d="M5.3 5h13.4a2 2 0 0 1 1.9 1.4L21 13v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4l2.4-6.6A2 2 0 0 1 5.3 5Z" />
    </Base>
  ),
  Key: (p: P) => (
    <Base {...p}>
      <circle cx="8" cy="15" r="4.5" />
      <path d="m11.5 11.5 8-8M17 4l3 3M14.5 8.5 17 11" />
    </Base>
  ),
  Chart: (p: P) => (
    <Base {...p}>
      <path d="M4 4v15a1 1 0 0 0 1 1h15" />
      <path d="M8 15.5v-3M12 15.5v-6M16 15.5v-9" />
    </Base>
  ),
  Card: (p: P) => (
    <Base {...p}>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <path d="M2.5 9.5h19M6 14.5h4" />
    </Base>
  ),
  Link: (p: P) => (
    <Base {...p}>
      <path d="M9.5 14.5 14.5 9.5" />
      <path d="M8 11 6 13a3.5 3.5 0 0 0 5 5l2-2M16 13l2-2a3.5 3.5 0 0 0-5-5l-2 2" />
    </Base>
  ),
  Plug: (p: P) => (
    <Base {...p}>
      <path d="M9 3v5M15 3v5" />
      <path d="M6 8h12v3a6 6 0 0 1-12 0V8Z" />
      <path d="M12 17v4" />
    </Base>
  ),
  Message: (p: P) => (
    <Base {...p}>
      <path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H9l-4 3.5V16.5a1.5 1.5 0 0 1 0-0V7A1.5 1.5 0 0 1 4 5.5Z" />
      <path d="M8 10h8M8 13h5" />
    </Base>
  ),
  Palette: (p: P) => (
    <Base {...p}>
      <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.9 1.8-1.9 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.8-1.7H16a5 5 0 0 0 5-5c0-3.9-4-7-9-7Z" />
      <circle cx="7.5" cy="12" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="10" cy="8" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="8" r="1.1" fill="currentColor" stroke="none" />
    </Base>
  ),
  Code: (p: P) => (
    <Base {...p}>
      <path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" />
    </Base>
  ),
  Doc: (p: P) => (
    <Base {...p}>
      <path d="M6 2.5h8l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V4A1.5 1.5 0 0 1 6 2.5Z" />
      <path d="M13.5 2.5V7h4.5M9 12h6M9 15.5h6" />
    </Base>
  ),
  Copy: (p: P) => (
    <Base {...p}>
      <rect x="8.5" y="8.5" width="12" height="12" rx="2" />
      <path d="M4.5 15.5A1.5 1.5 0 0 1 3 14V5a2 2 0 0 1 2-2h9a1.5 1.5 0 0 1 1.5 1.5" />
    </Base>
  ),
  Download: (p: P) => (
    <Base {...p}>
      <path d="M12 3v12m0 0 4-4m-4 4-4-4" />
      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </Base>
  ),
  Filter: (p: P) => (
    <Base {...p}>
      <path d="M3 5.5h18l-7 8v5l-4 2v-7l-7-8Z" />
    </Base>
  ),
  Calendar: (p: P) => (
    <Base {...p}>
      <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
    </Base>
  ),
  Clock: (p: P) => (
    <Base {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Base>
  ),
  External: (p: P) => (
    <Base {...p}>
      <path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
    </Base>
  ),
  Trend: (p: P) => (
    <Base {...p}>
      <path d="M3 16.5 9 10l4 4 8-8" />
      <path d="M21 10V6h-4" />
    </Base>
  ),
  Dots: (p: P) => (
    <Base {...p}>
      <circle cx="12" cy="5" r="1.4" />
      <circle cx="12" cy="12" r="1.4" />
      <circle cx="12" cy="19" r="1.4" />
    </Base>
  ),
  Edit: (p: P) => (
    <Base {...p}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </Base>
  ),
  Eye: (p: P) => (
    <Base {...p}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </Base>
  ),
  ArrowDown: (p: P) => (
    <Base {...p}>
      <path d="M12 5v14" />
      <path d="m6 13 6 6 6-6" />
    </Base>
  ),
  Percent: (p: P) => (
    <Base {...p}>
      <line x1="19" y1="5" x2="5" y2="19" />
      <circle cx="6.5" cy="6.5" r="2.5" />
      <circle cx="17.5" cy="17.5" r="2.5" />
    </Base>
  ),
};

export function Logo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      width={32}
      height={32}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="9" fill="url(#gw)" />
      <path
        d="M21.5 12.5A6.2 6.2 0 0 0 10 15.9a6.2 6.2 0 0 0 11.5 3.3M16.2 16h5.6"
        stroke="#fff"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <defs>
        <linearGradient id="gw" x1="0" y1="0" x2="32" y2="32">
          <stop stopColor="#6366f1" />
          <stop offset="1" stopColor="#4338ca" />
        </linearGradient>
      </defs>
    </svg>
  );
}
