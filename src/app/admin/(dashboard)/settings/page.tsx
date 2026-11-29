import { SettingsForm } from "@/components/admin/settings-form";
import { clientEnv } from "@/lib/env";
export const metadata = {
  title: "General settings",
  alternates: { canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin/settings` },
};
export default function Page() {
  return (
    <>
      <SettingsForm />
    </>
  );
}
