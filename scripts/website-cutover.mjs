import assert from "node:assert/strict";
import { samplePosts } from "../src/lib/blogs/sample-posts.ts";

const command = process.argv[2];
if (command === "export") {
  const escapeMarkdown = (value) =>
    value.replace(/[\\`*_{}\[\]<>#!|]/g, "\\$&");
  const records = samplePosts.map((post) => ({
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    category: post.category,
    publishedAt: post.publishedAt,
    featured: post.featured,
    content: post.sections
      .map(
        (section) =>
          "## " +
          escapeMarkdown(section.heading) +
          "\n\n" +
          section.paragraphs.map(escapeMarkdown).join("\n\n"),
      )
      .join("\n\n"),
  }));
  process.stdout.write(JSON.stringify(records, null, 2) + "\n");
} else if (command === "verify") {
  const api = new URL(process.argv[3]);
  assert.ok(
    /\/api\/v1\/?$/.test(api.pathname),
    "Provide the deployed API base ending in /api/v1.",
  );
  api.pathname = api.pathname.replace(/\/?$/, "/");
  const origin = new URL(process.argv[4]);
  const canonicalOrigin = new URL(process.argv[5] ?? origin.origin).origin;
  async function get(url) {
    const result = await fetch(url, {
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    assert.equal(result.status, 200, String(url));
    return result;
  }
  const settings = (await (await get(new URL("settings/public", api))).json())
    .data;
  assert.ok(settings.website_name);
  assert.equal(
    settings.canonical_site_url,
    canonicalOrigin,
    "Configure the website canonical to the deployment origin before verifying a live cutover.",
  );
  const sitemap = await (await get(new URL("/sitemap.xml", origin))).text();
  for (const legacy of samplePosts) {
    const path = "/blogs/" + legacy.slug;
    const post = (
      await (await get(new URL("blogs/" + legacy.slug, api))).json()
    ).data;
    assert.equal(post.slug, legacy.slug);
    assert.equal(post.seo.canonical_url, canonicalOrigin + path);
    assert.equal(post.published_at.slice(0, 10), legacy.publishedAt);
    assert.ok(
      sitemap.includes("<loc>" + canonicalOrigin + path + "</loc>"),
      path + " is missing from the sitemap",
    );
    const html = await (await get(new URL(path, origin))).text();
    assert.ok(
      html.includes(canonicalOrigin + path),
      path + " canonical is missing from HTML",
    );
    assert.ok(
      html.includes("BlogPosting"),
      path + " structured data is missing",
    );
    assert.ok(
      html.includes("og:image"),
      path + " is missing social media metadata",
    );
  }
  console.log(
    "Verified " +
      samplePosts.length +
      " legacy article URLs, canonicals, dates, structured data, and sitemap entries.",
  );
} else {
  throw new Error(
    "Usage: node scripts/website-cutover.mjs export | verify <api-base> <site-origin> [canonical-origin]",
  );
}
