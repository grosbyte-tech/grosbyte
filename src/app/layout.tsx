import { getPublicSettings } from "@/lib/website/public-api";
import type { Metadata } from "next";
import { Urbanist } from "next/font/google";
import { arap007 } from "@/fonts";
import "./globals.css";
import { LanguageProvider } from "@/contexts/language-context";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { JsonLd } from "@/components/seo/json-ld";
import { getOrganizationSchema, getWebSiteSchema } from "@/lib/seo/schema";

const urbanist = Urbanist({
  variable: "--font-urbanist",
  subsets: ["latin"],
  display: "swap",
});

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

export async function generateMetadata(): Promise<Metadata> {
  const site = await getPublicSettings();
  if (!site) return fallbackMetadata;
  return {
    ...fallbackMetadata,
    metadataBase: new URL(site.canonical_site_url),
    title: { default: site.site_title, template: site.title_template || "%s" },
    description: site.meta_description,
    applicationName: site.website_name,
    icons: {
      icon: site.favicon_url,
      shortcut: site.favicon_url,
      apple: site.favicon_url,
    },
    robots: { index: site.robots_index, follow: site.robots_follow },
    openGraph: {
      type: "website",
      url: site.canonical_site_url,
      title: site.default_og_title || site.site_title,
      description: site.default_og_description || site.meta_description,
      locale: site.default_locale,
      siteName: site.website_name,
      images: [site.default_og_image_url],
    },
    twitter: {
      card: site.twitter_card,
      title: site.default_og_title || site.site_title,
      description: site.default_og_description || site.meta_description,
      images: [site.default_og_image_url],
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const site = await getPublicSettings();
  const jsonLd = [getOrganizationSchema(site), getWebSiteSchema(site)];
  return (
    <html
      lang="en"
      className={`${urbanist.variable} ${arap007.variable} light`}
      suppressHydrationWarning
    >
      {/* Extensions may inject body attributes such as cz-shortcut-listen before hydration. */}
      <body suppressHydrationWarning>
        <LanguageProvider>
          <Navbar site={site} />
          {children}
          <Footer site={site} />
        </LanguageProvider>
        <JsonLd data={jsonLd} />
      </body>
    </html>
  );
}
