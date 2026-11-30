import { SecurityForm } from "@/components/admin/security";
import { clientEnv } from "@/lib/env";
export const metadata = {
  title: "Reset password",
  alternates: {
    canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin/forgot-password`,
  },
};
export default function Page() {
  return <SecurityForm reset={true} />;
}
