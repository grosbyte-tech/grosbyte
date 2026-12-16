import "server-only";
import { cache } from "react";
import type { Metadata } from "next";
import { apiEnv, companyOsAdminUrl, hasApiConfiguration } from "@/lib/env";
import type { PublicSettings, ResolvedSeo } from "./types";
export function publishedPath(path: string) {
  const aliases: Record<string, string> = {
    "/services": "/custom-software-development",
    "/services/custom-software-development": "/custom-software-development",
    "/services/web-mobile-applications": "/web-mobile-applications",
    "/services/digital-marketing": "/digital-marketing",
  };
  return aliases[path] ?? path;
}
async function publicGet<T>(path: string): Promise<T | null> {
  if (!hasApiConfiguration()) return null;
  try {
    const { base } = apiEnv();
    const result = await fetch(`${base}${path}`, {
      ...(companyOsAdminUrl()
        ? { cache: "no-store" }
        : { next: { revalidate: 300 } }),
      signal: AbortSignal.timeout(5000),
    });
    if (!result.ok) throw new Error(`HTTP ${result.status}`);
    const payload = await result.json();
    return payload.data ?? null;
  } catch {
    console.warn(
      `Public API unavailable: ${path}; using existing website defaults.`,
    );
    return null;
  }
}
function https(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}
export function brandImage(
  url: string,
  origin: string,
  kind: "logo" | "favicon" | "og",
) {
  const backendDefault =
    kind === "logo"
      ? "https://grosbyte.com/logo.png"
      : "https://grosbyte.com/icons/logo-removebg.png";
  const assets = {
    logo: "logo.png",
    favicon: "logo-transparent.png",
    og: "og-default.png",
  };
  return url === backendDefault
    ? `${origin}/images/brand/${assets[kind]}`
    : url;
}
export const getPublicSettings = cache(async () => {
  const value = await publicGet<PublicSettings>("/settings/public");
  if (
    !value ||
    !https(value.canonical_site_url) ||
    new URL(value.canonical_site_url).origin !==
      value.canonical_site_url.replace(/\/$/, "") ||
    !https(value.logo_url) ||
    !https(value.favicon_url) ||
    !https(value.default_og_image_url)
  )
    return null;
  return {
    ...value,
    logo_url: brandImage(value.logo_url, value.canonical_site_url, "logo"),
    favicon_url: brandImage(
      value.favicon_url,
      value.canonical_site_url,
      "favicon",
    ),
    default_og_image_url: brandImage(
      value.default_og_image_url,
      value.canonical_site_url,
      "og",
    ),
  };
});
export const getPageSeo = cache((key: string) =>
  publicGet<ResolvedSeo>(`/seo/pages/${key}`),
);
export async function publicMetadata(
  key: string,
  fallback: Metadata,
): Promise<Metadata> {
  const seo = await getPageSeo(key);
  if (!seo || !https(seo.canonical_url) || !https(seo.og_image_url))
    return fallback;
  const canonical = new URL(seo.canonical_url);
  canonical.pathname = publishedPath(canonical.pathname);
  const image = brandImage(seo.og_image_url, canonical.origin, "og");
  return {
    title: { absolute: seo.title },
    description: seo.meta_description,
    alternates: { canonical: canonical.href },
    robots: { index: seo.robots_index, follow: seo.robots_follow },
    openGraph: {
      type: "website",
      title: seo.og_title,
      description: seo.og_description,
      url: canonical.href,
      locale: seo.locale,
      images: [image],
    },
    twitter: {
      card: seo.twitter_card,
      title: seo.og_title,
      description: seo.og_description,
      images: [image],
    },
  };
}
export async function globalMetadata(fallback: Metadata): Promise<Metadata> {
  const s = await getPublicSettings();
  if (!s) return fallback;
  return {
    ...fallback,
    metadataBase: new URL(s.canonical_site_url),
    title: { default: s.site_title, template: s.title_template || "%s" },
    description: s.meta_description,
    applicationName: s.website_name,
    icons: {
      icon: s.favicon_url,
      shortcut: s.favicon_url,
      apple: s.favicon_url,
    },
    robots: { index: s.robots_index, follow: s.robots_follow },
    openGraph: {
      type: "website",
      title: s.default_og_title || s.site_title,
      description: s.default_og_description || s.meta_description,
      siteName: s.website_name,
      locale: s.default_locale,
      url: s.canonical_site_url,
      images: [s.default_og_image_url],
    },
    twitter: {
      card: s.twitter_card,
      title: s.default_og_title || s.site_title,
      description: s.default_og_description || s.meta_description,
      images: [s.default_og_image_url],
    },
  };
}
