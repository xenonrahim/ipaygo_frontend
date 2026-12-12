"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/Icons";
import { cn } from "@/lib/cn";

const TABS = [
  { href: "/charges", label: "Default MFS + Type", icon: Icon.Card },
  { href: "/charges/roles", label: "Role-Based Rates", icon: Icon.Shield },
  { href: "/charges/users", label: "User-Based Rates", icon: Icon.Users },
];

export function ChargesTabs() {
  const pathname = usePathname();
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-1.5 shadow-card">
      {TABS.map((t) => {
        const active = pathname === t.href;
        const TabIcon = t.icon;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] font-medium transition-all",
              active
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            )}
          >
            <TabIcon width={15} height={15} />
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
