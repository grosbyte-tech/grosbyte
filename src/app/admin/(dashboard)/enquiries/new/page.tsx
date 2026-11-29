import { NewEnquiry } from "@/components/admin/enquiries";
import { clientEnv } from "@/lib/env";
export const metadata = {
  title: "Create enquiry",
  alternates: {
    canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin/enquiries/new`,
  },
};
export default function Page() {
  return (
    <>
      <NewEnquiry />
    </>
  );
}
