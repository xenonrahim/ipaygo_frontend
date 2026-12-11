"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppSelector } from "@/store/hooks";
import { SplashScreen } from "@/components/shell/SplashScreen";

export default function RootPage() {
  const router = useRouter();
  const { token, hydrated } = useAppSelector((s) => s.auth);

  useEffect(() => {
    if (!hydrated) return;
    router.replace(token ? "/overview" : "/login");
  }, [hydrated, token, router]);

  return <SplashScreen />;
}
