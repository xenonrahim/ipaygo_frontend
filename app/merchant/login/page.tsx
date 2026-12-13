import { AuthPortal } from "@/components/auth/AuthPortal";

export default function MerchantLoginPage() {
  return <AuthPortal portal="merchant" initialMode="login" />;
}
