import { SettingsForm } from "@/components/admin/settings-form";
import { clientEnv } from "@/lib/env";
export const metadata = {
  title: "Global SEO",
  alternates: {
    canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin/settings/seo`,
  },
};
export default function Page() {
  return (
    <>
      <SettingsForm seo />
    </>
  );
}
