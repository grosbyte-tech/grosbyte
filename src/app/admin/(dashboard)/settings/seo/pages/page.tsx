import { PageSeoManager } from "@/components/admin/page-seo";
import { clientEnv } from "@/lib/env";
export const metadata = {
  title: "Page SEO",
  alternates: {
    canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin/settings/seo/pages`,
  },
};
export default function Page() {
  return (
    <>
      <PageSeoManager />
    </>
  );
}
