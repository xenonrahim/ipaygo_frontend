import { AuthenticatedShell } from "./AuthenticatedShell";

export const instant = false;

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AuthenticatedShell>{children}</AuthenticatedShell>;
}
