"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { getTokenExpiryMs, logout, syncSession, updateToken } from "@/store/authSlice";
import { apiSlice, useGetMeQuery, useRefreshSessionMutation } from "@/store/apiSlice";
import { AppShell } from "@/components/shell/AppShell";
import { SplashScreen } from "@/components/shell/SplashScreen";

const REFRESH_IF_REMAINING_MS = 30 * 60 * 1000;
const SESSION_CHECK_INTERVAL_MS = 60 * 1000;

export function AuthenticatedShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const { token, user, hydrated } = useAppSelector((s) => s.auth);
  const [refreshSession] = useRefreshSessionMutation();
  const refreshingRef = useRef(false);

  const {
    data: meData,
    isLoading: meLoading,
    isError: meError,
    refetch: refetchMe,
  } = useGetMeQuery(undefined, {
    skip: !hydrated || !token,
  });

  useEffect(() => {
    if (!hydrated || !token) return;

    const maybeRefresh = async () => {
      const expMs = getTokenExpiryMs(token);
      if (expMs === null) return;
      const remaining = expMs - Date.now();
      if (remaining <= 0) {
        dispatch(logout());
        return;
      }
      if (remaining > REFRESH_IF_REMAINING_MS || refreshingRef.current) return;

      refreshingRef.current = true;
      try {
        const session = await refreshSession().unwrap();
        if (session?.token) {
          dispatch(updateToken(session.token));
          dispatch(syncSession({ user: session.user, permissions: session.permissions }));
        }
      } catch {
        // 401 is handled by baseQueryWithAuth; transient errors retry on next tick.
      } finally {
        refreshingRef.current = false;
      }
    };

    void maybeRefresh();
    const timer = setInterval(() => {
      void maybeRefresh();
    }, SESSION_CHECK_INTERVAL_MS);

    const onFocus = () => {
      void maybeRefresh();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void maybeRefresh();
      }
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [hydrated, token, refreshSession, dispatch]);

  useEffect(() => {
    if (!hydrated || !token) return;
    const apiBase =
      process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8081";
    const wsUrl = apiBase.replace(/^http/, "ws") + "/api/ws/transactions";
    let ws: WebSocket | null = null;
    let closed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (closed) return;
      try {
        ws = new WebSocket(wsUrl, ["bearer", token]);
        ws.onmessage = (ev) => {
          if (closed) return;
          try {
            const msg = JSON.parse(ev.data) as { type?: string };
            if (msg?.type === "connected") return;
          } catch {
            // Non-JSON payload still triggers refresh.
          }
          void refetchMe();
          dispatch(apiSlice.util.invalidateTags(["UserNotifications", "Users"]));
        };
        ws.onclose = () => {
          if (!closed) {
            reconnectTimer = setTimeout(connect, 3000);
          }
        };
      } catch {
        // Ignore WebSocket errors and retry on next mount.
      }
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [hydrated, token, refetchMe, dispatch]);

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
    if (!hydrated || !token || !meError || meData) return;
    const t = setInterval(() => {
      void refetchMe();
    }, 5000);
    return () => clearInterval(t);
  }, [hydrated, token, meError, meData, refetchMe]);

  if (!hydrated) return <SplashScreen />;
  if (!token || !user) return <SplashScreen label="Redirecting to sign in" />;
  if (meError && !meData) return <SplashScreen label="Reconnecting to backend…" />;
  if (meLoading && !meData) return <SplashScreen label="Connecting to backend" />;

  return <AppShell>{children}</AppShell>;
}
