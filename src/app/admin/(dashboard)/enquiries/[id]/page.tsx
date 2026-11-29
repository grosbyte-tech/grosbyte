import { EnquiryDetail } from "@/components/admin/enquiries";
import { clientEnv } from "@/lib/env";
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  return {
    title: "Enquiry details",
    alternates: {
      canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin/enquiries/${encodeURIComponent((await params).id)}`,
    },
  };
}
export default async function Page({ params }: Props) {
  return <EnquiryDetail id={(await params).id} />;
}
