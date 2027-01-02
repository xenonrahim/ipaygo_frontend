export type IconName =
  | "Grid" | "Users" | "User" | "Hierarchy" | "Shield" | "Settings" | "Store"
  | "Receipt" | "Chart" | "Card" | "Link" | "Plug" | "Message"
  | "Palette" | "Code" | "Doc" | "Bell" | "Percent" | "Mail" | "Clock";

export type NavSection = "Workspace" | "Administration" | "Preferences";

export interface NavLeaf {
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

export interface NavGroup {
  id: string;
  label: string;
  icon: IconName;
  section: NavSection;
  children: Omit<NavLeaf, "section">[];
}

export type NavItem = NavLeaf | NavGroup;

export function isNavGroup(item: NavItem): item is NavGroup {
  return "children" in item;
}

export const SECTION_ORDER: NavSection[] = [
  "Workspace",
  "Administration",
  "Preferences",
];

export const NAV: NavItem[] = [
  // Workspace — core daily operations
  { href: "/overview", label: "Dashboard", icon: "Grid", section: "Workspace" },
  {
    href: "/transactions",
    label: "Transactions",
    icon: "Receipt",
    permissions: ["transactions:read"],
    section: "Workspace",
  },
  {
    href: "/merchants",
    label: "Merchants",
    icon: "Store",
    permissions: ["merchants:read", "users:read"],
    section: "Workspace",
  },
  {
    id: "agents-partners",
    label: "Agents & Partners",
    icon: "Hierarchy",
    section: "Workspace",
    children: [
      {
        href: "/agents",
        label: "Agents",
        icon: "User",
        permissions: ["users:read", "agents:read"],
      },
      {
        href: "/network",
        label: "Partner Network",
        icon: "Hierarchy",
        permissions: ["users:read"],
        roles: ["admin"],
      },
    ],
  },
  {
    href: "/mfs",
    label: "MFS Accounts",
    icon: "Card",
    permissions: ["users:read", "agents:read", "transactions:create"],
    roles: ["admin", "partner", "agent"],
    section: "Workspace",
  },
  {
    href: "/panel-history",
    label: "Panel History",
    icon: "Doc",
    permissions: ["balance:manage", "roles:manage"],
    roles: ["admin"],
    section: "Workspace",
  },
  {
    href: "/charges",
    label: "Charges & Rates",
    icon: "Percent",
    permissions: ["balance:manage", "roles:manage"],
    section: "Workspace",
  },
  {
    href: "/my-charges",
    label: "My Charges & Rates",
    icon: "Percent",
    roles: ["merchant", "partner", "agent"],
    section: "Workspace",
  },
  {
    href: "/reports",
    label: "Reports",
    icon: "Chart",
    permissions: ["dashboard:view", "users:read"],
    section: "Workspace",
  },

  // Administration — grouped into collapsible dropdown menus
  {
    id: "users-access",
    label: "Users & Access",
    icon: "Users",
    section: "Administration",
    children: [
      {
        href: "/users",
        label: "Users",
        icon: "User",
        permissions: ["users:read"],
      },
      {
        href: "/directory",
        label: "Directory",
        icon: "Users",
        permissions: ["users:read", "agents:read"],
      },
      {
        href: "/roles",
        label: "Roles & Access",
        icon: "Shield",
        permissions: ["roles:read"],
      },
    ],
  },
  {
    id: "platform-settings",
    label: "Settings",
    icon: "Settings",
    section: "Administration",
    children: [
      {
        href: "/gateway",
        label: "Aggregators",
        icon: "Plug",
        roles: ["admin"],
      },
      {
        href: "/mfs-settings",
        label: "MFS Settings",
        icon: "Card",
        roles: ["admin"],
      },
      {
        href: "/brand-settings",
        label: "Brand Settings",
        icon: "Palette",
        roles: ["admin"],
        preview: true,
      },
      {
        href: "/developers",
        label: "Developers",
        icon: "Code",
        roles: ["merchant"],
      },
      {
        href: "/system-settings",
        label: "System Settings",
        icon: "Settings",
        roles: ["admin"],
        preview: true,
      },
      {
        href: "/cron-jobs",
        label: "Cron Jobs",
        icon: "Clock",
        roles: ["admin"],
      },
      {
        href: "/smtp-settings",
        label: "SMTP",
        icon: "Mail",
        roles: ["admin"],
      },
    ],
  },
  {
    href: "/blocked-ips",
    label: "Blocked IPs",
    icon: "Shield",
    section: "Administration",
    roles: ["admin"],
  },
  {
    href: "/notices",
    label: "Notices",
    icon: "Bell",
    section: "Administration",
    roles: ["admin"],
  },

  // Preferences — personal account & session
  { href: "/account", label: "Account", icon: "User", section: "Preferences" },
];

function isAllowed(
  item: { roles?: string[]; permissions?: string[] },
  permissions: string[],
  role?: string
) {
  if (item.roles && (!role || !item.roles.includes(role))) return false;
  if (!item.permissions?.length) return true;
  return item.permissions.some((p) => permissions.includes(p));
}

export function visibleNav(permissions: string[], role?: string): NavItem[] {
  const result: NavItem[] = [];

  for (const item of NAV) {
    if (isNavGroup(item)) {
      const visibleChildren = item.children.filter((child) =>
        isAllowed(child, permissions, role)
      );
      if (visibleChildren.length === 0) continue;
      // Unwrap single-child groups so non-admin roles get a direct link instead of a 1-item dropdown
      if (visibleChildren.length === 1) {
        result.push({ ...visibleChildren[0], section: item.section });
      } else {
        result.push({ ...item, children: visibleChildren });
      }
    } else if (isAllowed(item, permissions, role)) {
      result.push(item);
    }
  }

  return result;
}

export function isHrefActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

export function findNavMatch(pathname: string): {
  label: string;
  href: string;
  parentLabel?: string;
} | null {
  for (const item of NAV) {
    if (isNavGroup(item)) {
      const child = item.children.find((c) => isHrefActive(pathname, c.href));
      if (child) {
        return { label: child.label, href: child.href, parentLabel: item.label };
      }
    } else if (isHrefActive(pathname, item.href)) {
      return { label: item.label, href: item.href };
    }
  }
  return null;
}
