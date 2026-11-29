import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArticleLayout } from "@/components/blogs/article-layout";
import { JsonLd } from "@/components/seo/json-ld";
import { findPost, relatedPosts } from "@/lib/blogs/repository";
import { getPublicSettings } from "@/lib/api/public";
type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await findPost((await params).slug);
  if (!post || !post.seo) notFound();
  const s = post.seo;
  return {
    title: { absolute: s.title },
    description: s.meta_description,
    alternates: { canonical: s.canonical_url },
    robots: { index: s.robots_index, follow: s.robots_follow },
    openGraph: {
      type: "article",
      title: s.og_title,
      description: s.og_description,
      url: s.canonical_url,
      locale: s.locale,
      images: [s.og_image_url],
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
    },
    twitter: {
      card: s.twitter_card,
      title: s.og_title,
      description: s.og_description,
      images: [s.og_image_url],
    },
  };
}
export default async function Page({ params }: Props) {
  const post = await findPost((await params).slug);
  if (!post) notFound();
  const [related, settings] = await Promise.all([
    relatedPosts(post),
    getPublicSettings(),
  ]);
  const origin = settings?.canonical_site_url || "https://grosbyte.com";
  const publisher = {
    "@type": "Organization",
    name: settings?.company_name || "Grosbyte Technologies",
    url: origin,
    logo: {
      "@type": "ImageObject",
      url: settings?.logo_url || `${origin}/images/brand/logo.png`,
    },
  };
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: post.title,
          description: post.excerpt,
          datePublished: post.publishedAt,
          dateModified: post.updatedAt,
          image: post.coverImage || post.seo?.og_image_url,
          mainEntityOfPage: post.seo?.canonical_url,
          author: publisher,
          publisher,
        }}
      />
      <ArticleLayout post={post} related={related} />
    </>
  );
}
