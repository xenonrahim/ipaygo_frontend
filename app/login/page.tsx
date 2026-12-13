"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AuthPortal, type AuthPortalType } from "@/components/auth/AuthPortal";

function inferPortal(next: string | null): AuthPortalType {
  if (!next) return "merchant";
  if (next.startsWith("/agent") || next.startsWith("/agents")) return "agent";
  if (next.startsWith("/admin")) return "admin";
  return "merchant";
}

function LoginInner() {
  const searchParams = useSearchParams();
  return <AuthPortal portal={inferPortal(searchParams.get("next"))} initialMode="login" />;
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthPortal portal="merchant" initialMode="login" />}>
      <LoginInner />
    </Suspense>
  );
}
