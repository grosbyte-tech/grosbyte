import type { MetadataRoute } from "next";
import { getPublicSettings } from "@/lib/website/public-api";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getPublicSettings();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/"],
    },
    sitemap:
      (settings?.canonical_site_url ?? "https://grosbyte.com") + "/sitemap.xml",
  };
}
