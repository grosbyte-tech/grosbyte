import { api } from "./client";
import type { Page, ResolvedSeo } from "./types";
export interface CategoryInput {
  name: string;
  slug: string;
  description: string;
}
export interface Category extends CategoryInput {
  id: string;
  created_at: string;
  updated_at: string;
}
export interface BlogInput {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category_id: string;
  cover_image_id: string | null;
  og_image_id: string | null;
  is_featured: boolean;
  seo_title: string;
  seo_description: string;
}
export interface AdminBlog extends BlogInput {
  id: string;
  author_id: string;
  status: "draft" | "published";
  published_at: string | null;
  created_at: string;
  updated_at: string;
}
export interface BlogDetail extends AdminBlog {
  category_name: string;
  category_slug: string;
  cover_image_url?: string;
  cover_image_alt?: string;
  og_image_url?: string;
}
export interface PublicBlog {
  title: string;
  slug: string;
  excerpt: string;
  category_name: string;
  category_slug: string;
  cover_image_url: string;
  cover_image_alt: string;
  published_at: string;
  updated_at: string;
}
export interface PublicBlogDetail extends PublicBlog {
  content: string;
  seo: ResolvedSeo;
}
export interface BlogFilters {
  page?: number;
  page_size?: number;
  search?: string;
  category?: string;
  status?: string;
}
export function blogQuery(filters: BlogFilters = {}) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(filters))
    if (v !== undefined && v !== "") q.set(k, String(v));
  return q.toString();
}
const root = "/admin/blogs";
const categoriesRoot = "/admin/blog/categories";
export const blogs = {
  list: (filters: BlogFilters) =>
    api<Page<BlogDetail>>(`${root}?${blogQuery(filters)}`),
  get: (id: string) => api<BlogDetail>(`${root}/${id}`),
  save: (input: BlogInput, id?: string) =>
    api<AdminBlog>(id ? `${root}/${id}` : root, {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(input),
    }),
  status: (id: string, publish: boolean) =>
    api<AdminBlog>(`${root}/${id}/${publish ? "publish" : "unpublish"}`, {
      method: "POST",
    }),
  remove: (id: string) =>
    api<{ message: string }>(`${root}/${id}`, { method: "DELETE" }),
};
export const categories = {
  list: () => api<Category[]>(categoriesRoot),
  save: (input: CategoryInput, id?: string) =>
    api<Category>(id ? `${categoriesRoot}/${id}` : categoriesRoot, {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(input),
    }),
  remove: (id: string) =>
    api<{ message: string }>(`${categoriesRoot}/${id}`, { method: "DELETE" }),
};
export const emptyBlog: BlogInput = {
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  category_id: "",
  cover_image_id: null,
  og_image_id: null,
  is_featured: false,
  seo_title: "",
  seo_description: "",
};
export function blogInput(post: BlogInput): BlogInput {
  return Object.fromEntries(
    Object.keys(emptyBlog).map((key) => [key, post[key as keyof BlogInput]]),
  ) as unknown as BlogInput;
}
export function validateBlog(input: BlogInput) {
  for (const [key, max] of Object.entries({
    title: 200,
    slug: 200,
    excerpt: 1000,
    content: 50000,
    seo_title: 200,
    seo_description: 500,
  })) {
    const value = input[key as keyof BlogInput] as string;
    if (Array.from(value).length > max)
      throw new Error(`${key} exceeds ${max} characters.`);
    if (["title", "slug", "excerpt", "content"].includes(key) && !value.trim())
      throw new Error(`${key} is required.`);
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(input.slug) || input.slug === "featured")
    throw new Error("Use a lowercase hyphenated slug; featured is reserved.");
  if (!input.category_id) throw new Error("Select a category.");
  if (new TextEncoder().encode(JSON.stringify(input)).length > 65536)
    throw new Error(
      "This article exceeds the 64 KiB request limit. Shorten the content.",
    );
}
