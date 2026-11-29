import type { ResolvedSeo } from "@/lib/api/types";
export const blogCategories = [
  "Web Development",
  "Software Development",
  "Business Automation",
  "Digital Marketing",
  "Technology & Business",
] as const;
export type BlogCategory = (typeof blogCategories)[number];
export type BlogPost = {
  slug: string;
  title: string;
  category: string;
  categorySlug?: string;
  updatedAt?: string;
  content?: string;
  seo?: ResolvedSeo;
  excerpt: string;
  publishedAt: string;
  serviceSlug: string;
  featured: boolean;
  coverImage?: string;
  coverImageAlt?: string;
  sections: { heading: string; paragraphs: string[] }[];
};
export type BlogSummary = Omit<BlogPost, "sections"> & {
  readingMinutes?: number;
};
