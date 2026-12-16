import { websitePageMetadata } from "@/lib/website/metadata";
import { getPublicSettings } from "@/lib/website/public-api";
import { PageShell } from "@/components/editorial/page-shell";
import { serviceMetadata } from "@/components/services/service-ui";
import { ContactPageContent } from "@/components/contact/contact-page-content";

const fallbackMetadata = serviceMetadata(
  "Contact Us",
  "Talk to Grosbyte about software, websites, business automation, or digital marketing. Share your project requirements with our team in Kathmandu, Nepal.",
  "/contact",
);

export function generateMetadata() {
  return websitePageMetadata("contact", fallbackMetadata);
}

export default async function ContactPage() {
  return (
    <PageShell>
      <ContactPageContent site={await getPublicSettings()} />
    </PageShell>
  );
}
