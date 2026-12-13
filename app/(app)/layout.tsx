import { Suspense } from "react";
import { AuthenticatedShell } from "./AuthenticatedShell";

export const instant = false;

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={null}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
