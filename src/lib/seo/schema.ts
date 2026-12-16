import type { PublicSettings } from "@/lib/website/public-api";
import { publicationTime } from "@/lib/blogs/presentation";

export function getOrganizationSchema(site?: PublicSettings) {
  const origin = site?.canonical_site_url ?? "https://grosbyte.com";
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": origin + "/#organization",
    name: site?.company_name ?? "Grosbyte Technologies",
    url: origin,
    logo: new URL(site?.logo_url ?? "/images/brand/logo.png", origin).href,
    description:
      site?.site_description ??
      "Practical software, websites, web and mobile applications, automation, and digital marketing for your business.",
    email: site?.contact_email ?? "contact@grosbyte.com",
    telephone: site?.contact_phone ?? "+9779869793130",
    sameAs: site
      ? [
          site.instagram_url,
          site.facebook_url,
          site.linkedin_url,
          site.github_url,
          site.youtube_url,
        ].filter(Boolean)
      : [
          "https://www.instagram.com/grosbyte.tech/",
          "https://www.facebook.com/profile.php?id=61591801983966",
          "https://www.linkedin.com/company/grosbyte-technologies",
          "https://github.com/grosbyte-tech",
        ],
  };
}

export function getWebSiteSchema(site?: PublicSettings) {
  const origin = site?.canonical_site_url ?? "https://grosbyte.com";
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": origin + "/#website",
    name: site?.website_name ?? "Grosbyte Technologies",
    url: origin,
    publisher: {
      "@id": origin + "/#organization",
    },
    inLanguage: site?.default_locale.replace("_", "-") ?? "en-US",
  };
}

export function getBlogPostingSchema(
  post: {
    title: string;
    excerpt: string;
    slug: string;
    publishedAt: string;
    updatedAt?: string;
    seo?: { canonical_url: string; og_image_url: string };
    coverImage?: string;
    category: string;
  },
  site?: PublicSettings,
) {
  const origin = site?.canonical_site_url ?? "https://grosbyte.com";
  const url = post.seo?.canonical_url ?? `${origin}/blogs/${post.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    url,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    datePublished: publicationTime(post.publishedAt),
    dateModified: publicationTime(post.updatedAt ?? post.publishedAt),
    articleSection: post.category,
    image:
      (post.seo?.og_image_url !== "https://grosbyte.com/icons/logo-removebg.png"
        ? post.seo?.og_image_url
        : undefined) ||
      post.coverImage ||
      "https://grosbyte.com/images/brand/og-default.png",
    author: {
      "@type": "Organization",
      name: site?.company_name ?? "Grosbyte Technologies",
      url: origin,
    },
    publisher: {
      "@type": "Organization",
      name: site?.company_name ?? "Grosbyte Technologies",
      url: origin,
      logo: {
        "@type": "ImageObject",
        url: new URL(site?.logo_url ?? "/images/brand/logo.png", origin).href,
      },
    },
  };
}

export function getBreadcrumbListSchema(
  items: Array<{ name: string; url?: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => {
      const element: Record<string, unknown> = {
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
      };
      if (item.url) {
        element.item = item.url.startsWith("http")
          ? item.url
          : `https://grosbyte.com${item.url}`;
      }
      return element;
    }),
  };
}

export function getServiceSchema(service: {
  title: string;
  summary: string;
  slug: string;
  category?: string;
}) {
  const url =
    service.slug === "custom-software-development" ||
    service.slug === "web-mobile-applications" ||
    service.slug === "digital-marketing"
      ? `https://grosbyte.com/${service.slug}`
      : `https://grosbyte.com/services/${service.slug}`;

  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.title,
    description: service.summary,
    url,
    serviceType: service.category || service.title,
    provider: {
      "@type": "Organization",
      name: "Grosbyte Technologies",
      url: "https://grosbyte.com",
    },
    areaServed: {
      "@type": "Country",
      name: "Nepal",
    },
  };
}
