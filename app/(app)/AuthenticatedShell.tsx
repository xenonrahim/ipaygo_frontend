"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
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
  const dispatch = useAppDispatch();
  const { token, user, hydrated } = useAppSelector((s) => s.auth);

  const { data: meData } = useGetMeQuery(undefined, { skip: !hydrated || !token });

  useEffect(() => {
    if (meData) {
      dispatch(syncSession(meData));
    }
  }, [meData, dispatch]);

  useEffect(() => {
    if (hydrated && !token) router.replace("/login");
  }, [hydrated, token, router]);

  if (!hydrated) return <SplashScreen />;
  if (!token || !user) return <SplashScreen label="Redirecting to sign in" />;

  return <AppShell>{children}</AppShell>;
}
