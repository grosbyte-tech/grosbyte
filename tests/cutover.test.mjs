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
