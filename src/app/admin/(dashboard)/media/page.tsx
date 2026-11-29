import { MediaLibrary } from "@/components/admin/media-library";
import { clientEnv } from "@/lib/env";
export const metadata = {
  title: "Media library",
  alternates: { canonical: `${clientEnv.NEXT_PUBLIC_SITE_URL}/admin/media` },
};
export default function Page() {
  return (
    <>
      <h1>Media library</h1>
      <MediaLibrary />
    </>
  );
}
