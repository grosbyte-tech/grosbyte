import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArticleLayout } from "@/components/blogs/article-layout";
import { serviceMetadata } from "@/components/services/service-ui";
import { JsonLd } from "@/components/seo/json-ld";
import { getBlogPostingSchema } from "@/lib/seo/schema";
import { findPost, relatedPosts } from "@/lib/blogs/repository";
import { publicationTime } from "@/lib/blogs/presentation";
import { managedMetadata } from "@/lib/website/metadata";
import { getPublicSettings } from "@/lib/website/public-api";
import { getService } from "@/lib/services";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await findPost(slug);
  if (!post) notFound();

  if (post.seo) {
    const site = await getPublicSettings();
    const base = managedMetadata(post.seo, site?.website_name);
    return {
      ...base,
      openGraph: {
        ...base.openGraph,
        type: "article",
        publishedTime: publicationTime(post.publishedAt),
        modifiedTime: post.updatedAt,
        tags: [post.category],
      },
    };
  }

  const metadata = serviceMetadata(
    post.title,
    post.excerpt,
    `/blogs/${post.slug}`,
  );

  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      publishedTime: publicationTime(post.publishedAt),
      tags: [post.category, "Grosbyte Insights"],
      images: post.coverImage
        ? [
            {
              url: post.coverImage,
              alt: post.coverImageAlt || post.title,
              width: 1200,
              height: 630,
            },
          ]
        : metadata.openGraph?.images,
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.excerpt,
      images: post.coverImage ? [post.coverImage] : undefined,
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await findPost(slug);
  if (!post) notFound();

  const related = await relatedPosts(post);
  const service = post.serviceSlug ? getService(post.serviceSlug) : undefined;
  const site = await getPublicSettings();

  return (
    <>
      <JsonLd data={getBlogPostingSchema(post, site)} />
      <ArticleLayout post={post} related={related} service={service} />
    </>
  );
}
