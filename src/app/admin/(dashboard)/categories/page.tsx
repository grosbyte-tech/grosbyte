import { clientEnv } from "@/lib/env";
import { Categories } from "@/components/admin/categories";
export const metadata = {
  title: "Categories",
  alternates: {
    canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin/categories`,
  },
};
export default function Page() {
  return <Categories />;
}
