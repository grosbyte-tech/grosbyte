import assert from "node:assert/strict";
import { test } from "node:test";
import { blogServer } from "./helpers/blog-server.mjs";

const admin = "https://company-os.example.test/website";

async function companyOsServer(t) {
  const server = await blogServer({ companyOsAdminUrl: admin });
  t.after(server.close);
  return server;
}

test("Old admin pages redirect to the Company OS dashboard", async (t) => {
  const { origin } = await companyOsServer(t);
  for (const [route, section] of [
    ["/admin", ""],
    ["/admin/login", ""],
    ["/admin/categories", "/categories"],
    ["/admin/settings/seo/pages", "/seo"],
    ["/admin/enquiries/example", "/enquiries"],
  ]) {
    const response = await fetch(origin + route, { redirect: "manual" });
    assert.equal(response.status, 307, route);
    assert.equal(response.headers.get("location"), admin + section);
  }
});

test("Legacy admin submissions are rejected before redirecting", async (t) => {
  const { origin, requests } = await companyOsServer(t);
  const response = await fetch(origin + "/admin/login", {
    method: "POST",
    redirect: "manual",
  });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("location"), null);
  assert.equal(requests.length, 0);
});

test("Company OS mode does not forward old admin authentication", async (t) => {
  const { origin, requests } = await companyOsServer(t);
  const response = await fetch(origin + "/api/backend/auth/me", {
    headers: { cookie: "__Host-grosbyte_admin=fixture" },
  });
  assert.equal(response.status, 404);
  assert.ok(!requests.some(({ path }) => path.startsWith("/api/v1/auth")));
});

test("Company OS mode serves published articles", async (t) => {
  const { origin, requests } = await companyOsServer(t);
  const published = await fetch(origin + "/blogs/backend-article");
  assert.equal(published.status, 200);
  assert.match(await published.text(), /Safe heading/);
  assert.ok(
    requests.some(
      ({ path, method }) =>
        path === "/api/v1/blogs/backend-article" && method === "HEAD",
    ),
  );
});

test("Company OS mode sends a non-indexable HTTP 404 for unpublished articles", async (t) => {
  const { origin } = await companyOsServer(t);
  const draft = await fetch(origin + "/blogs/draft-article");
  assert.equal(draft.status, 404);
  assert.equal(draft.headers.get("x-robots-tag"), "noindex");
});

test("Company OS downtime returns a retryable HTTP 503", async (t) => {
  const { origin } = await companyOsServer(t);
  const response = await fetch(origin + "/blogs/unavailable-article");
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("retry-after"), "30");
  assert.equal(response.headers.get("cache-control"), "no-store");
});
