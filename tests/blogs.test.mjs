import { test } from "node:test";
import assert from "node:assert/strict";
import { blogServer } from "./helpers/blog-server.mjs";
import { chromium } from "playwright";
test("Public backend blogs: filters, SEO, safe Markdown, and unpublished routes", async () => {
  const server = await blogServer();
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
    await page.goto(server.origin + "/blogs/backend-article");
    assert.equal(await page.title(), "Backend article | Grosbyte");
    assert.equal(
      await page.locator(".markdown-content strong").textContent(),
      "Bold",
    );
    assert.equal(await page.locator(".markdown-content table").count(), 1);
    assert.equal(await page.locator(".markdown-content script").count(), 0);
    assert.equal(
      await page.locator('.markdown-content a[href^="javascript:"]').count(),
      0,
    );
    assert.equal(
      await page
        .locator('meta[property="article:modified_time"]')
        .getAttribute("content"),
      "2026-01-03T12:00:00Z",
    );
    await page.goto(
      server.origin + "/blogs?category=engineering&search=missing",
    );
    assert.equal(await page.locator(".article-card").count(), 0);
    assert.ok(
      server.requests.some(
        (r) =>
          r.path === "/api/v1/blogs" &&
          r.query.search === "missing" &&
          r.query.category === "engineering",
      ),
    );
    await page.goto(server.origin + "/blogs");
    assert.ok(
      (await page.locator('a[href="/blogs/backend-article"]').count()) > 0,
    );
    const missing = await page.goto(server.origin + "/blogs/draft-article");
    assert.ok(
      missing.status() === 404 ||
        (await page.locator('meta[name="robots"][content="noindex"]').count()) >
          0,
    );
    assert.equal(await page.locator(".blog-article").count(), 0);
    await page.goto(server.origin + "/admin/blogs");
    await page.waitForURL("**/admin/login");
    assert.ok(page.url().includes("/admin/login"));
    assert.ok(
      server.requests.every((r) => r.method === "GET"),
      "No test mutates backend data",
    );
  } finally {
    await browser?.close();
    await server.close();
  }
});

test("Admin editor saves exact draft payload, inserts formatting, protects unsaved edits and publishes", async () => {
  const server = await blogServer();
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      extraHTTPHeaders: { Cookie: "__Host-grosbyte_admin=test-session" },
    });
    const page = await context.newPage();
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
    const category = {
      id: "22222222-2222-4222-8222-222222222222",
      name: "Engineering",
      slug: "engineering",
      description: "",
    };
    const writes = [];
    let saved;
    await page.route("**/api/backend/**", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      let data;
      if (url.pathname.endsWith("/auth/me"))
        data = {
          id: "11111111-1111-4111-8111-111111111111",
          email: "test@example.com",
          is_active: true,
        };
      else if (url.pathname.endsWith("/admin/blog/categories"))
        data = [category];
      else if (
        request.method() === "POST" &&
        url.pathname.endsWith("/admin/blogs")
      ) {
        const input = request.postDataJSON();
        writes.push(input);
        saved = {
          ...input,
          id: "44444444-4444-4444-8444-444444444444",
          author_id: "11111111-1111-4111-8111-111111111111",
          status: "draft",
          published_at: null,
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        };
        data = saved;
      } else if (request.method() === "PATCH") {
        writes.push(request.postDataJSON());
        data = { ...saved, ...request.postDataJSON() };
      } else if (url.pathname.endsWith("/publish")) {
        assert.equal(request.postData(), null);
        data = {
          ...saved,
          status: "published",
          published_at: "2026-01-01T00:00:00Z",
        };
      } else if (url.pathname.endsWith("/admin/blogs"))
        data = { items: [], total: 0, page: 1, page_size: 20 };
      else
        return route.fulfill({
          status: 404,
          json: { error: { code: "not_found", message: "Missing" } },
        });
      await route.fulfill({ json: { data } });
    });
    await page.goto(server.origin + "/admin/blogs/new");
    await page.getByLabel("Title", { exact: true }).fill("My article");
    await page.getByLabel("Slug", { exact: true }).fill("my-article");
    await page.getByLabel("Excerpt", { exact: true }).fill("A useful excerpt");
    await page.getByLabel("Category").selectOption(category.id);
    await page
      .getByLabel("Article content", { exact: true })
      .fill("Hello world");
    await page.getByLabel("Article content", { exact: true }).selectText();
    await page.getByRole("button", { name: "Bold", exact: true }).click();
    assert.equal(
      await page.getByLabel("Article content", { exact: true }).inputValue(),
      "**Hello world**",
    );
    page.once("dialog", (d) => d.dismiss());
    await page.getByRole("link", { name: "All blogs", exact: true }).click();
    assert.ok(page.url().endsWith("/admin/blogs/new"));
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await page.getByRole("status").filter({ hasText: "Blog saved." }).waitFor();
    assert.equal(writes.length, 1);
    assert.equal(writes[0].content, "**Hello world**");
    assert.equal(writes[0].status, undefined);
    assert.equal(writes[0].category_id, category.id);
    page.once("dialog", (d) => d.accept());
    await page
      .getByRole("button", { name: "Save and publish", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Blog published." })
      .waitFor();
    assert.ok(
      await page
        .getByRole("button", { name: "Unpublish", exact: true })
        .count(),
    );
  } finally {
    await browser?.close();
    await server.close();
  }
});
