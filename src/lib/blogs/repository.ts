import { richText } from "./rich-text";
import "server-only";
import { cache } from "react";
import { apiEnv, hasApiConfiguration } from "@/lib/env";
import { brandImage } from "@/lib/api/public";
import {
  blogQuery,
  type BlogFilters,
  type PublicBlog,
  type PublicBlogDetail,
  type Category,
} from "@/lib/api/blogs";
import type { Page } from "@/lib/api/types";
import type { BlogPost, BlogSummary } from "./types";
import { samplePosts } from "./sample-posts";
async function get<T>(path: string): Promise<T | null> {
  if (!hasApiConfiguration()) return null;
  const response = await fetch(`${apiEnv().base}${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 404) return null;
  if (!response.ok)
    throw new Error("Articles are temporarily unavailable. Please try again.");
  const body = await response.json();
  if (!("data" in body)) throw new Error("Invalid blog response.");
  return body.data;
}
export function summary(post: PublicBlog): BlogSummary {
  const bundled = samplePosts.find((article) => article.slug === post.slug);
  return {
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    category: post.category_name,
    categorySlug: post.category_slug,
    publishedAt: post.published_at,
    updatedAt: post.updated_at,
    coverImage: post.cover_image_url || bundled?.coverImage || "",
    coverImageAlt: post.cover_image_url
      ? post.cover_image_alt
      : bundled?.coverImageAlt || "",
    serviceSlug: "",
    featured: false,
    content_format: post.content_format ?? "markdown",
  };
}
export function summarizePost(post: BlogPost): BlogSummary {
  return {
    ...post,
    readingMinutes: Math.max(
      1,
      Math.ceil(
        (post.content_format === "tiptap_json_v1"
          ? richText(post.content_json)
          : post.content || ""
        ).split(/\s+/).length / 200,
      ),
    ),
  };
}
export async function listPage(filters: BlogFilters = {}, featured = false) {
  const data = await get<Page<PublicBlog>>(
    `/blogs${featured ? "/featured" : ""}?${blogQuery(filters)}`,
  );
  return {
    ...(data || {
      total: 0,
      page: filters.page || 1,
      page_size: filters.page_size || 20,
    }),
    items: (data?.items || []).map(summary),
  };
}
export async function listPosts(): Promise<BlogSummary[]> {
  return (await listPage({ page_size: 3 })).items;
}
export async function featuredPosts() {
  return (await listPage({ page_size: 3 }, true)).items;
}
export async function allPublishedPosts() {
  const result: BlogSummary[] = [];
  let page = 1;
  while (true) {
    const data = await listPage({ page, page_size: 100 });
    result.push(...data.items);
    if (page * 100 >= data.total || !data.items.length) break;
    page++;
  }
  return result;
}
export const findPost = cache(
  async (slug: string): Promise<BlogPost | undefined> => {
    if (slug === "featured" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))
      return undefined;
    const post = await get<PublicBlogDetail>(`/blogs/${slug}`);
    if (!post) return undefined;
    return {
      ...summary(post),
      content: post.content,
      content_format: post.content_format ?? "markdown",
      content_json: post.content_json,
      seo: {
        ...post.seo,
        og_image_url: brandImage(
          post.seo.og_image_url,
          new URL(post.seo.canonical_url).origin,
          "og",
        ),
      },
      sections: [],
    };
  },
);
export async function relatedPosts(post: BlogPost) {
  return (
    (
      await get<Page<PublicBlog>>(`/blogs/${post.slug}/related?page_size=3`)
    )?.items.map(summary) || []
  );
}
export async function publicCategories() {
  return (await get<Category[]>("/blog/categories")) || [];
}
