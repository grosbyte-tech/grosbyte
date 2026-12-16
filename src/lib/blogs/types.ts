import type { PublicSeo } from "@/lib/website/public-api";

export const blogCategories = [
  "Web Development",
  "Software Development",
  "Business Automation",
  "Digital Marketing",
  "Technology & Business",
] as const;
export type BlogCategory = string;
export type BlogPost = {
  slug: string;
  title: string;
  category: BlogCategory;
  excerpt: string;
  publishedAt: string;
  serviceSlug?: string;
  updatedAt?: string;
  managed?: boolean;
  featured?: boolean;
  coverImage?: string;
  coverImageAlt?: string;
  content?:
    | { format: "markdown"; value: string }
    | { format: "tiptap"; value: unknown };
  seo?: PublicSeo;
  sections: { heading: string; paragraphs: string[] }[];
};
export type BlogSummary = Omit<BlogPost, "sections" | "content" | "seo"> & {
  readingMinutes?: number;
};
