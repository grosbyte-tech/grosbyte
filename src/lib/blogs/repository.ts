import { cache } from "react";
import { websiteApiBase } from "@/lib/env";
import { readPublicApi, type PublicSeo } from "@/lib/website/public-api";
import { samplePosts } from "./sample-posts";
import { summarizePost } from "./presentation";
import type { BlogPost, BlogSummary } from "./types";

interface PublicBlogSummary {
  slug: string;
  title: string;
  excerpt: string;
  category_name: string;
  category_slug: string;
  cover_image_url: string;
  cover_image_alt: string;
  published_at: string;
  updated_at: string;
}
interface PublicBlog extends PublicBlogSummary {
  content_format: "markdown" | "tiptap_json_v1";
  content?: string;
  content_json?: unknown;
  seo: PublicSeo;
}
interface BlogPage {
  items: PublicBlogSummary[];
  total: number;
}

function localCover(row: PublicBlogSummary) {
  const legacy = samplePosts.find((post) => post.slug === row.slug);
  return {
    coverImage: row.cover_image_url || legacy?.coverImage,
    coverImageAlt: row.cover_image_url
      ? row.cover_image_alt
      : legacy?.coverImageAlt,
    serviceSlug: legacy?.serviceSlug,
  };
}

function summary(row: PublicBlogSummary): BlogSummary {
  return {
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    category: row.category_name,
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
    managed: true,
    ...localCover(row),
  };
}

export async function listPosts(): Promise<BlogSummary[]> {
  if (!websiteApiBase()) {
    return [...samplePosts]
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .map(summarizePost);
  }

  const items = new Map<string, BlogSummary>();
  for (let page = 1; page <= 500; page++) {
    const result = await readPublicApi<BlogPage>(
      "blogs?page_size=100&page=" + page,
    );
    if (!result)
      throw new Error("Website API blog configuration is unavailable.");
    for (const row of result.items) items.set(row.slug, summary(row));
    if (result.items.length < 100 || page * 100 >= result.total)
      return [...items.values()];
  }
  throw new Error("Website blog index exceeds the sitemap limit.");
}

export async function featuredPosts(): Promise<BlogSummary[]> {
  if (!websiteApiBase()) return (await listPosts()).slice(0, 3);
  const featured = await readPublicApi<BlogPage>("blogs/featured?page_size=3");
  const items = featured?.items.map(summary) ?? [];
  if (items.length === 3) return items;
  const latest = await readPublicApi<BlogPage>("blogs?page_size=3");
  return [
    ...items,
    ...(latest?.items.map(summary) ?? []).filter(
      (row) => !items.some((post) => post.slug === row.slug),
    ),
  ].slice(0, 3);
}

export const findPost = cache(
  async (slug: string): Promise<BlogPost | undefined> => {
    if (!websiteApiBase())
      return samplePosts.find((post) => post.slug === slug);
    if (
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      slug.length > 200 ||
      slug === "featured"
    )
      return undefined;
    const post = await readPublicApi<PublicBlog>(
      "blogs/" + encodeURIComponent(slug),
      true,
    );
    if (!post) return undefined;
    if (
      post.content_format === "markdown" &&
      typeof post.content === "string"
    ) {
      return {
        ...summary(post),
        sections: [],
        content: { format: "markdown", value: post.content },
        seo: post.seo,
      };
    }
    if (post.content_format === "tiptap_json_v1" && post.content_json) {
      return {
        ...summary(post),
        sections: [],
        content: { format: "tiptap", value: post.content_json },
        seo: post.seo,
      };
    }
    throw new Error("Published post has an unsupported content format.");
  },
);

export async function relatedPosts(post: BlogPost): Promise<BlogSummary[]> {
  if (websiteApiBase()) {
    const related = await readPublicApi<BlogPage>(
      "blogs/" + encodeURIComponent(post.slug) + "/related?page_size=3",
      true,
    );
    return related?.items.map(summary) ?? [];
  }
  return (await listPosts())
    .filter((item) => item.slug !== post.slug)
    .sort(
      (a, b) =>
        Number(b.category === post.category) -
        Number(a.category === post.category),
    )
    .slice(0, 3);
}
