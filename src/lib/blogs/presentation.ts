import type { BlogPost, BlogSummary } from "./types";

export function publicationTime(value: string) {
  return value.length === 10 ? value + "T00:00:00Z" : value;
}

function richText(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const node = value as { text?: unknown; content?: unknown };
  return typeof node.text === "string"
    ? node.text
    : Array.isArray(node.content)
      ? node.content.map(richText).join(" ")
      : "";
}

export function summarizePost(post: BlogPost): BlogSummary {
  const { sections, content } = post;
  const plain =
    content?.format === "markdown"
      ? content.value
      : content?.format === "tiptap"
        ? richText(content.value)
        : sections
            .flatMap((section) => [section.heading, ...section.paragraphs])
            .join(" ");
  const words = plain.trim().split(/\s+/).length;
  return {
    slug: post.slug,
    title: post.title,
    category: post.category,
    excerpt: post.excerpt,
    publishedAt: post.publishedAt,
    updatedAt: post.updatedAt,
    serviceSlug: post.serviceSlug,
    managed: post.managed,
    featured: post.featured,
    coverImage: post.coverImage,
    coverImageAlt: post.coverImageAlt,
    readingMinutes: Math.max(1, Math.ceil(words / 200)),
  };
}
