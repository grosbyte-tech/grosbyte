import { clientEnv } from "@/lib/env";
import { BlogEditor } from "@/components/admin/blog-editor";
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  return {
    title: "Edit blog",
    alternates: {
      canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin/blogs/${encodeURIComponent((await params).id)}/edit`,
    },
  };
}
export default async function Page({ params }: Props) {
  return <BlogEditor id={(await params).id} />;
}
