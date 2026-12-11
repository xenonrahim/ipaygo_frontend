"use client";

import { useAppSelector } from "@/store/hooks";
import { Sidebar } from "@/components/shell/Sidebar";
import { Topbar } from "@/components/shell/Topbar";
import { LiveEngine } from "@/components/shell/LiveEngine";
import { ImpersonationBar } from "@/components/shell/ImpersonationBar";
import { cn } from "@/lib/cn";

export function AppShell({ children }: { children: React.ReactNode }) {
  const collapsed = useAppSelector((s) => s.ui.sidebarCollapsed);

  return (
    <div className="min-h-screen bg-canvas">
      <LiveEngine />
      <Sidebar />
      <div
        className={cn(
          "flex min-h-screen flex-col transition-[padding] duration-250 ease-out",
          collapsed ? "lg:pl-[72px]" : "lg:pl-[260px]"
        )}
      >
        <ImpersonationBar />
        <Topbar />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div
            className="mx-auto w-full max-w-[1280px]"
            style={{ animation: "var(--animate-fade-in)" }}
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
