"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { syncSession } from "@/store/authSlice";
import { useGetMeQuery } from "@/store/apiSlice";
import { AppShell } from "@/components/shell/AppShell";
import { SplashScreen } from "@/components/shell/SplashScreen";

export function AuthenticatedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const { token, user, hydrated } = useAppSelector((s) => s.auth);

  const {
    data: meData,
    isLoading: meLoading,
    isError: meError,
  } = useGetMeQuery(undefined, { skip: !hydrated || !token });

  useEffect(() => {
    if (meData) {
      dispatch(syncSession(meData));
    }
  }, [meData, dispatch]);

  useEffect(() => {
    if (hydrated && !token) {
      const target =
        pathname && pathname !== "/overview" && pathname !== "/"
          ? `/login?next=${encodeURIComponent(pathname)}`
          : "/login";
      router.replace(target);
    }
  }, [hydrated, token, pathname, router]);

  useEffect(() => {
    if (hydrated && token && meError && !meData) {
      router.replace("/");
    }
  }, [hydrated, token, meError, meData, router]);

  if (!hydrated) return <SplashScreen />;
  if (!token || !user) return <SplashScreen label="Redirecting to sign in" />;
  if (meError && !meData) return <SplashScreen label="Backend not connected" />;
  if (meLoading && !meData) return <SplashScreen label="Connecting to backend" />;

  return <AppShell>{children}</AppShell>;
}
