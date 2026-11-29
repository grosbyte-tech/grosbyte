import { Overview } from "@/components/admin/overview";
import { clientEnv } from "@/lib/env";
export const metadata = {
  title: "Overview",
  alternates: { canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin` },
};
export default function Page() {
  return (
    <>
      <Overview />
    </>
  );
}
