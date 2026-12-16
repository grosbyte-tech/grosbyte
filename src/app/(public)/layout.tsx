import { getPublicSettings, globalMetadata } from "@/lib/api/public";
import { WebsiteProvider } from "@/contexts/website-context";
import type { Metadata } from "next";
import { LanguageProvider } from "@/contexts/language-context";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { JsonLd } from "@/components/seo/json-ld";
import { getOrganizationSchema, getWebSiteSchema } from "@/lib/seo/schema";
const defaultTitle =
  "Grosbyte Technologies | Software & Website Development Nepal";
const description =
  "Practical software, websites, web and mobile applications, automation, and digital marketing for your business. Discuss your project with Grosbyte Technologies in Nepal.";

const fallbackMetadata: Metadata = {
  metadataBase: new URL("https://grosbyte.com"),
  title: {
    default: defaultTitle,
    template: "%s | Grosbyte Technologies",
  },
  description,
  applicationName: "Grosbyte Technologies",
  keywords: [
    "custom software Nepal",
    "web platforms and ecommerce",
    "mobile app development",
    "digital growth strategy",
    "product design and brand growth",
    "AI integration",
  ],
  icons: {
    icon: "/images/brand/logo-transparent.png",
    shortcut: "/images/brand/logo-transparent.png",
    apple: "/images/brand/logo-transparent.png",
  },
  openGraph: {
    url: "https://grosbyte.com",
    title: defaultTitle,
    description,
    type: "website",
    locale: "en_US",
    siteName: "Grosbyte Technologies",
    images: [
      {
        url: "/images/brand/og-default.png",
        width: 1200,
        height: 630,
        alt: "Grosbyte Technologies - Software & Website Development Nepal",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: defaultTitle,
    description,
    images: ["/images/brand/og-default.png"],
  },
};

export const dynamic = "force-dynamic";
export function generateMetadata() {
  return globalMetadata(fallbackMetadata);
}
export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getPublicSettings();
  return (
    <WebsiteProvider value={settings}>
      <LanguageProvider>
        <Navbar />
        {children}
        <Footer />
        <JsonLd
          data={[getOrganizationSchema(settings), getWebSiteSchema(settings)]}
        />
      </LanguageProvider>
    </WebsiteProvider>
  );
}
