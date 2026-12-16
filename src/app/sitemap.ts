import type { MetadataRoute } from "next";
import { serviceDetails } from "@/lib/services";
import { listPosts } from "@/lib/blogs/repository";
import { getPageSeo, getPublicSettings } from "@/lib/website/public-api";
import { publicCanonical } from "@/lib/website/metadata";

const BASE_URL = "https://grosbyte.com";
const pillars = [
  "custom-software-development",
  "web-mobile-applications",
  "digital-marketing",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [settings, posts] = await Promise.all([
    getPublicSettings(),
    listPosts(),
  ]);
  const base = settings?.canonical_site_url ?? BASE_URL;
  const pages = [
    { key: "home", path: "", changeFrequency: "weekly", priority: 1 },
    ...pillars.map((slug) => ({
      key: "service-" + slug,
      path: "/" + slug,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    { key: "about", path: "/about", changeFrequency: "monthly", priority: 0.7 },
    {
      key: "contact",
      path: "/contact",
      changeFrequency: "monthly",
      priority: 0.7,
    },
    { key: "", path: "/blogs", changeFrequency: "weekly", priority: 0.8 },
    ...serviceDetails
      .filter((service) => !pillars.includes(service.slug))
      .map((service) => ({
        key: "service-" + service.slug,
        path: "/services/" + service.slug,
        changeFrequency: "monthly" as const,
        priority: 0.8,
      })),
  ] as const;
  const candidates = await Promise.all(
    pages.map(async (page) => {
      const seo = settings && page.key ? await getPageSeo(page.key) : undefined;
      if ((seo?.robots_index ?? settings?.robots_index) === false) return null;
      const url = base + page.path;
      if (seo && publicCanonical(seo.canonical_url) !== url) return null;
      return {
        url,
        changeFrequency: page.changeFrequency,
        priority: page.priority,
      } as const;
    }),
  );
  const entries: MetadataRoute.Sitemap = candidates.filter(
    (entry) => entry !== null,
  );
  if (settings?.robots_index !== false) {
    for (const post of posts)
      entries.push({
        url: base + "/blogs/" + post.slug,
        lastModified: new Date(post.updatedAt ?? post.publishedAt),
        priority: 0.7,
        changeFrequency: "monthly",
      });
  }
  return entries;
}
