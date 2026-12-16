import type { Metadata } from "next";
import { getPageSeo, getPublicSettings, type PublicSeo } from "./public-api";

export function publicCanonical(value: string) {
  const url = new URL(value);
  if (
    ["/services", "/services/custom-software-development"].includes(
      url.pathname,
    )
  )
    url.pathname = "/custom-software-development";
  if (url.pathname === "/services/web-mobile-applications")
    url.pathname = "/web-mobile-applications";
  if (url.pathname === "/services/digital-marketing")
    url.pathname = "/digital-marketing";
  return url.pathname === "/" ? url.origin : url.href;
}

export function managedMetadata(seo: PublicSeo, siteName?: string): Metadata {
  const image =
    seo.og_image_url === "https://grosbyte.com/icons/logo-removebg.png"
      ? "/images/brand/og-default.png"
      : seo.og_image_url;
  return {
    title: { absolute: seo.title },
    description: seo.meta_description,
    alternates: { canonical: publicCanonical(seo.canonical_url) },
    robots: { index: seo.robots_index, follow: seo.robots_follow },
    openGraph: {
      title: seo.og_title,
      description: seo.og_description,
      url: publicCanonical(seo.canonical_url),
      type: "website",
      locale: seo.locale,
      siteName,
      images: image ? [image] : [],
    },
    twitter: {
      card: seo.twitter_card,
      title: seo.og_title,
      description: seo.og_description,
      images: image ? [image] : [],
    },
  };
}

export async function websitePageMetadata(
  key: string,
  fallback: Metadata,
): Promise<Metadata> {
  const [seo, site] = await Promise.all([getPageSeo(key), getPublicSettings()]);
  return seo ? managedMetadata(seo, site?.website_name) : fallback;
}

export async function blogIndexMetadata(fallback: Metadata): Promise<Metadata> {
  const settings = await getPublicSettings();
  if (!settings) return fallback;
  const canonical = settings.canonical_site_url + "/blogs";
  return {
    ...fallback,
    alternates: { canonical },
    robots: { index: settings.robots_index, follow: settings.robots_follow },
    openGraph: {
      ...fallback.openGraph,
      url: canonical,
      locale: settings.default_locale,
      siteName: settings.website_name,
      images: [settings.default_og_image_url],
    },
    twitter: {
      ...fallback.twitter,
      card: settings.twitter_card,
      images: [settings.default_og_image_url],
    },
  };
}
