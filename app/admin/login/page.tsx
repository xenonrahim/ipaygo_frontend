import { AuthPortal } from "@/components/auth/AuthPortal";

export default function AdminLoginPage() {
  return <AuthPortal portal="admin" initialMode="login" />;
}
