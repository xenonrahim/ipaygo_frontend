export type IconName =
  | "Grid" | "Users" | "Hierarchy" | "Shield" | "Settings" | "Store"
  | "Receipt" | "Chart" | "Card" | "Link" | "Plug" | "Message"
  | "Palette" | "Code" | "Doc";

export type NavSection = "Workspace" | "Payments" | "Operations" | "Administration";

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  /** Shown when the session holds any of these permissions. Empty = always visible. */
  permissions?: string[];
  roles?: string[];
  section: NavSection;
  /** Pages not yet backed by a live API endpoint — flagged in the UI. */
  preview?: boolean;
}

export const SECTION_ORDER: NavSection[] = [
  "Workspace",
  "Payments",
  "Operations",
  "Administration",
];

export const NAV: NavItem[] = [
  // Workspace
  { href: "/overview", label: "Dashboard", icon: "Grid", section: "Workspace" },
  {
    href: "/directory",
    label: "Directory",
    icon: "Users",
    permissions: ["users:read", "agents:read"],
    section: "Workspace",
  },

  // Payments
  { href: "/payments", label: "Payments", icon: "Card", permissions: ["transactions:read"], section: "Payments", preview: true },
  { href: "/payment-links", label: "Payment Links", icon: "Link", permissions: ["transactions:read"], section: "Payments", preview: true },
  { href: "/transactions", label: "Transactions", icon: "Receipt", permissions: ["transactions:read"], section: "Payments", preview: true },

  // Operations
  { href: "/merchants", label: "Merchants", icon: "Store", permissions: ["merchants:read", "users:read"], section: "Operations" },
  { href: "/customers", label: "Customers", icon: "Users", permissions: ["merchants:read", "users:read"], section: "Operations", preview: true },
  { href: "/gateways", label: "Gateways", icon: "Plug", permissions: ["merchants:read", "users:read"], section: "Operations", preview: true },
  { href: "/reports", label: "Reports", icon: "Chart", permissions: ["dashboard:view", "users:read"], section: "Operations" },
  { href: "/sms-data", label: "SMS Data", icon: "Message", permissions: ["dashboard:view", "users:read"], section: "Operations", preview: true },

  // Administration
  {
    href: "/network",
    label: "Partner Network",
    icon: "Hierarchy",
    permissions: ["users:read"],
    roles: ["admin"],
    section: "Administration",
  },
  { href: "/roles", label: "Roles & Access", icon: "Shield", permissions: ["roles:read"], section: "Administration" },
  { href: "/brand-settings", label: "Brand Settings", icon: "Palette", roles: ["admin"], section: "Administration", preview: true },
  { href: "/developers", label: "Developers", icon: "Code", roles: ["admin"], section: "Administration", preview: true },
  { href: "/system-settings", label: "System Settings", icon: "Settings", roles: ["admin"], section: "Administration", preview: true },
  { href: "/account", label: "Account", icon: "Settings", section: "Workspace" },
];

export function visibleNav(permissions: string[], role?: string) {
  return NAV.filter((item) => {
    if (item.roles && (!role || !item.roles.includes(role))) return false;
    if (!item.permissions?.length) return true;
    return item.permissions.some((p) => permissions.includes(p));
  });
}
