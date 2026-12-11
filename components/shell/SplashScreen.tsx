import { Logo } from "@/components/ui/Icons";

export function SplashScreen({ label = "Preparing your workspace" }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas">
      <Logo className="h-11 w-11 rounded-xl" />
      <div className="flex items-center gap-2 text-[13px] font-medium text-slate-400">
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-[1.75px] border-slate-300 border-t-brand-600" />
        {label}
      </div>
    </div>
  );
}
