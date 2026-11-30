import { SecurityForm } from "@/components/admin/security";
import { clientEnv } from "@/lib/env";
export const metadata = {
  title: "Security",
  alternates: { canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin/security` },
};
export default function Page() {
  return <SecurityForm reset={false} />;
}
