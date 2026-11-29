import { getPublicSettings, getPageSeo, publishedPath } from "@/lib/api/public";
import type { MetadataRoute } from "next";
import { serviceDetails } from "@/lib/services";
import { allPublishedPosts, findPost } from "@/lib/blogs/repository";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const settings = await getPublicSettings();
  const BASE_URL = settings?.canonical_site_url ?? "https://grosbyte.com";
  if (settings && !settings.robots_index) return [];
  // 1. Static Public Routes
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${BASE_URL}/custom-software-development`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/web-mobile-applications`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/digital-marketing`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/about`,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/contact`,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/blogs`,
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ];

  // 2. Dynamic Service Detail Routes (excluding the 3 pillar services that redirect to root routes)
  const dynamicServices: MetadataRoute.Sitemap = serviceDetails
    .filter(
      (service) =>
        service.slug !== "custom-software-development" &&
        service.slug !== "web-mobile-applications" &&
        service.slug !== "digital-marketing",
    )
    .map((service) => ({
      url: `${BASE_URL}/services/${service.slug}`,
      changeFrequency: "monthly",
      priority: 0.8,
    }));

  // 3. Dynamic Published Blog Post Routes
  const posts = await allPublishedPosts();
  const blogEntries = await Promise.all(
    posts.map(async (summary) => {
      const post = await findPost(summary.slug);
      const url = `${BASE_URL}/blogs/${summary.slug}`;
      if (
        !post ||
        post.seo?.robots_index === false ||
        (post.seo?.canonical_url && post.seo.canonical_url !== url)
      )
        return null;
      return {
        url,
        lastModified: new Date(post.updatedAt || post.publishedAt),
        changeFrequency: "monthly" as const,
        priority: 0.7,
      };
    }),
  );
  const dynamicBlogs: MetadataRoute.Sitemap = blogEntries.filter(
    (entry): entry is NonNullable<typeof entry> => entry !== null,
  );

  const routes = [...staticRoutes, ...dynamicServices, ...dynamicBlogs];
  const eligible = await Promise.all(
    routes.map(async (route) => {
      const path = new URL(route.url).pathname;
      if (path.startsWith("/blogs")) return route;
      const key =
        path === "/"
          ? "home"
          : path === "/about" || path === "/contact"
            ? path.slice(1)
            : `service-${path.split("/").pop()}`;
      const seo = await getPageSeo(key);
      if (
        seo &&
        (!seo.robots_index ||
          publishedPath(new URL(seo.canonical_url).pathname) !== path)
      )
        return null;
      return route;
    }),
  );
  return eligible.filter(
    (route): route is NonNullable<typeof route> => route !== null,
  );
}
