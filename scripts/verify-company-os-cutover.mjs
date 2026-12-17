import assert from "node:assert/strict";

const [websiteOrigin, apiBase, dashboardUrl] = process.argv.slice(2);
if (!websiteOrigin || !apiBase || !dashboardUrl) {
  console.error(
    "Usage: node scripts/verify-company-os-cutover.mjs <website-origin> <company-os-api-base> <company-os-website-dashboard>",
  );
  process.exit(2);
}

function deploymentUrl(input, path, label) {
  const url = new URL(input);
  assert.ok(
    url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      url.pathname.replace(/\/$/, "") === path,
    `Invalid ${label} URL`,
  );
  return url;
}

async function check(url, status, label) {
  const response = await fetch(url, {
    redirect: "manual",
    signal: AbortSignal.timeout(10_000),
  });
  assert.equal(
    response.status,
    status,
    `${label} returned HTTP ${response.status}; expected ${status}`,
  );
  return response;
}

try {
  const website = deploymentUrl(websiteOrigin, "", "website").origin;
  const api = deploymentUrl(apiBase, "/api/v1", "Company OS API");
  const dashboard = deploymentUrl(
    dashboardUrl,
    "/website",
    "Company OS dashboard",
  );
  const base = api.href.replace(/\/$/, "");
  const target = dashboard.href.replace(/\/$/, "");

  const admin = await check(
    website + "/admin/login",
    307,
    "Production admin cutover",
  );
  assert.equal(
    admin.headers.get("location"),
    target,
    "Production admin redirects to the wrong dashboard",
  );
  await check(website + "/api/backend/auth/me", 404, "Legacy auth proxy");
  const ready = await check(
    base + "/health/ready",
    200,
    "Company OS database readiness",
  );
  assert.equal(
    (await ready.json()).status,
    "ok",
    "Company OS database is not ready",
  );

  const settings = await check(
    base + "/settings/public",
    200,
    "Company OS public settings",
  );
  const { data: websiteSettings } = await settings.json();
  assert.equal(
    typeof websiteSettings?.website_name,
    "string",
    "Missing Company OS public settings",
  );
  const seo = await check(
    base + "/seo/pages/home",
    200,
    "Company OS homepage SEO",
  );
  const { data: homeSeo } = await seo.json();
  assert.equal(
    typeof homeSeo?.title,
    "string",
    "Missing Company OS homepage SEO",
  );

  const list = await check(
    base + "/blogs?page=1&page_size=1",
    200,
    "Company OS published blogs",
  );
  const { data: blogs } = await list.json();
  assert.ok(Array.isArray(blogs?.items), "Invalid Company OS blog response");
  const sitemap = await check(
    website + "/sitemap.xml",
    200,
    "Production sitemap",
  );
  assert.match(
    sitemap.headers.get("content-type") ?? "",
    /xml/i,
    "Production sitemap was not XML",
  );
  await sitemap.body?.cancel();
  if (blogs.items.length > 0) {
    const slug = blogs.items[0].slug;
    assert.match(
      slug,
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Invalid published blog slug",
    );
    const article = await check(
      website + "/blogs/" + slug,
      200,
      "Published Company OS article",
    );
    const html = await article.text();
    assert.match(
      html,
      /BlogPosting/,
      "Published article is missing structured data",
    );
  }

  console.log(
    "Company OS production redirect, public API, and website routes passed.",
  );
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Cutover verification failed.",
  );
  process.exitCode = 1;
}
