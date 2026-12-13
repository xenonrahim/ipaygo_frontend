import { AuthPortal, type AuthPortalType } from "@/components/auth/AuthPortal";

function inferPortal(next?: string): AuthPortalType {
  if (!next) return "merchant";
  if (next.startsWith("/agent") || next.startsWith("/agents")) return "agent";
  if (next.startsWith("/admin")) return "admin";
  return "merchant";
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const sp = await searchParams;
  return <AuthPortal portal={inferPortal(sp?.next)} initialMode="login" />;
}
