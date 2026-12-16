import type { MetadataRoute } from "next";
import { getPublicSettings } from "@/lib/api/public";
export const dynamic = "force-dynamic";
export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getPublicSettings();
  return {
    rules: {
      userAgent: "*",
      allow: settings?.robots_index === false ? undefined : "/",
      disallow: settings?.robots_index === false ? ["/"] : ["/api/", "/admin/"],
    },
    sitemap: `${settings?.canonical_site_url ?? "https://grosbyte.com"}/sitemap.xml`,
  };
}
