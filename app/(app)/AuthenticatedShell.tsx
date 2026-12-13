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
    refetch: refetchMe,
  } = useGetMeQuery(undefined, {
    skip: !hydrated || !token,
    pollingInterval: 4000,
  });

  useEffect(() => {
    if (!hydrated || !token) return;
    const apiBase =
      process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8081";
    const wsUrl = apiBase.replace(/^http/, "ws") + "/api/ws/transactions";
    let ws: WebSocket | null = null;
    let closed = false;
    try {
      ws = new WebSocket(wsUrl, ["bearer", token]);
      ws.onmessage = () => {
        if (!closed) void refetchMe();
      };
    } catch {
      // Polling fallback handles updates if WebSocket is unavailable.
    }
    return () => {
      closed = true;
      ws?.close();
    };
  }, [hydrated, token, refetchMe]);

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
