"use client";

import { Logo } from "@/components/ui/Icons";
import { useBrand } from "@/lib/useBrand";

export function SplashScreen({ label = "Preparing your workspace" }: { label?: string }) {
  const { brand } = useBrand();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas">
      <div className="relative flex h-16 w-16 items-center justify-center">
        <span className="absolute inset-0 animate-spin rounded-2xl border-2 border-slate-200 border-t-brand-600" />
        <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 shadow-sm">
          {brand?.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={brand.logo_url}
              alt={brand.brand_name || "Brand"}
              className="h-full w-full object-contain animate-pulse"
            />
          ) : (
            <Logo className="h-full w-full rounded-lg animate-pulse" />
          )}
        </div>
      </div>
      <div className="text-[13px] font-medium text-slate-400">{label}</div>
    </div>
  );
}
