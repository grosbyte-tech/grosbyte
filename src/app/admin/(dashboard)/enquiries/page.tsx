import { EnquiryList } from "@/components/admin/enquiries";
import { clientEnv } from "@/lib/env";
export const metadata = {
  title: "Contact enquiries",
  alternates: {
    canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin/enquiries`,
  },
};
export default function Page() {
  return (
    <>
      <EnquiryList />
    </>
  );
}
