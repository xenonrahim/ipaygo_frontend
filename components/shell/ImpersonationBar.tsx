"use client";

import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { stopImpersonation } from "@/store/authSlice";
import { pushToast } from "@/store/uiSlice";
import { Icon } from "@/components/ui/Icons";
import { roleStyle } from "@/lib/cn";

export function ImpersonationBar() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const impersonator = useAppSelector((s) => s.auth.impersonator);
  const user = useAppSelector((s) => s.auth.user);

  if (!impersonator || !user) return null;

  const rs = roleStyle(user.role);

  const exit = () => {
    const admin = impersonator.user.name;
    dispatch(stopImpersonation());
    dispatch(pushToast({ tone: "info", title: `Back to ${admin}` }));
    router.push("/overview");
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 bg-amber-500 px-4 py-2 text-white">
      <span className="flex items-center gap-2 text-[13px] font-medium">
        <Icon.Power width={15} height={15} />
        Viewing as <span className="font-semibold">{user.name}</span>
        <span className="hidden rounded-full bg-white/20 px-2 py-0.5 text-[11.5px] sm:inline">
          {rs.label}
        </span>
      </span>
      <button
        onClick={exit}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/95 px-3 py-1 text-[12.5px] font-semibold text-amber-700 transition-colors hover:bg-white"
      >
        <Icon.Logout width={14} height={14} />
        Return to {impersonator.user.name.split(" ")[0]}
      </button>
    </div>
  );
}
