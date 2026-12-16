import { cache } from "react";
import { websiteApiBase } from "@/lib/env";

export interface PublicSeo {
  page_key: string;
  path: string;
  title: string;
  meta_description: string;
  canonical_url: string;
  og_title: string;
  og_description: string;
  og_image_url: string;
  robots_index: boolean;
  robots_follow: boolean;
  twitter_card: "summary" | "summary_large_image";
  locale: string;
}

export interface PublicSettings {
  website_name: string;
  company_name: string;
  site_description: string;
  contact_email: string;
  contact_phone: string;
  whatsapp_number: string;
  business_address: string;
  facebook_url: string;
  instagram_url: string;
  linkedin_url: string;
  youtube_url: string;
  github_url: string;
  site_title: string;
  title_template: string;
  meta_description: string;
  canonical_site_url: string;
  default_og_title: string;
  default_og_description: string;
  default_og_image_url: string;
  logo_url: string;
  favicon_url: string;
  twitter_card: "summary" | "summary_large_image";
  default_locale: string;
  robots_index: boolean;
  robots_follow: boolean;
}

export async function readPublicApi<T>(path: string, allowMissing = false) {
  const base = websiteApiBase();
  if (!base) return undefined;
  const response = await fetch(new URL(path, base), {
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
    redirect: "error",
    headers: { Accept: "application/json" },
  });
  if (allowMissing && response.status === 404) return undefined;
  if (!response.ok)
    throw new Error(
      `Website API ${path.split("?")[0]} returned ${response.status}`,
    );
  const body = (await response.json()) as { data?: T };
  if (body.data == null)
    throw new Error("Website API returned an empty response.");
  return body.data;
}

export const getPublicSettings = cache(async () => {
  const site = await readPublicApi<PublicSettings>("settings/public");
  return (
    site && {
      ...site,
      logo_url:
        site.logo_url === "https://grosbyte.com/logo.png"
          ? "/images/brand/logo.png"
          : site.logo_url,
      favicon_url:
        site.favicon_url === "https://grosbyte.com/icons/logo-removebg.png"
          ? "/images/brand/logo-transparent.png"
          : site.favicon_url,
      default_og_image_url:
        site.default_og_image_url ===
        "https://grosbyte.com/icons/logo-removebg.png"
          ? "/images/brand/og-default.png"
          : site.default_og_image_url,
    }
  );
});
export const getPageSeo = cache((key: string) =>
  readPublicApi<PublicSeo>("seo/pages/" + encodeURIComponent(key)),
);
