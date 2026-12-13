import { AuthPortal } from "@/components/auth/AuthPortal";

export default function MerchantSignupPage() {
  return <AuthPortal portal="merchant" initialMode="register" />;
}
