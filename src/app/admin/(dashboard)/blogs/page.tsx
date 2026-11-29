import { clientEnv } from "@/lib/env";
import { Blogs } from "@/components/admin/blogs";
export const metadata = {
  title: "Blogs",
  alternates: { canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin/blogs` },
};
export default function Page() {
  return <Blogs />;
}
