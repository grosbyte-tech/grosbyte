import { clientEnv } from "@/lib/env";
import { BlogEditor } from "@/components/admin/blog-editor";
export const metadata = {
  title: "Create blog",
  alternates: {
    canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin/blogs/new`,
  },
};
export default function Page() {
  return <BlogEditor />;
}
