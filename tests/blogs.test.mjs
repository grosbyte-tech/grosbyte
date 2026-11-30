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
    let uploaded = false;
    const asset = {
      id: "33333333-3333-4333-8333-333333333333",
      secure_url: "https://res.cloudinary.com/test/image/upload/diagram.png",
      public_id: "diagram",
      resource_type: "image",
      mime_type: "image/png",
      format: "png",
      width: 800,
      height: 600,
      file_size: 1000,
      alt_text: "Diagram",
      created_at: "2026-01-01T00:00:00Z",
    };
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
      else if (url.pathname.endsWith("/admin/media")) {
        if (request.method() === "POST") {
          assert.match(
            request.headers()["content-type"],
            /multipart\/form-data/,
          );
          uploaded = true;
          data = asset;
        } else
          data = {
            items: uploaded ? [asset] : [],
            total: uploaded ? 1 : 0,
            page: 1,
            page_size: 20,
          };
      } else if (
        request.method() === "POST" &&
        url.pathname.endsWith("/admin/blogs")
      ) {
        const input = request.postDataJSON();
        writes.push(input);
        saved = {
          ...structuredClone(input),
          id: "44444444-4444-4444-8444-444444444444",
          author_id: "11111111-1111-4111-8111-111111111111",
          status: "draft",
          published_at: null,
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        };
        for (const node of saved.content_json.content)
          if (node.type === "image")
            node.attrs.src = asset.secure_url.replace(
              "diagram.png",
              "canonical.png",
            );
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
    await page
      .getByLabel("Article content", { exact: true })
      .press("ControlOrMeta+a");
    await page.getByRole("button", { name: "Bold", exact: true }).click();
    await page.getByRole("button", { name: "Underline", exact: true }).click();
    await page
      .getByRole("button", { name: "Strikethrough", exact: true })
      .click();
    for (const [label, color] of [
      ["Text color", "#2a68e1"],
      ["Highlight color", "#ffdd00"],
    ]) {
      await page.getByRole("button", { name: label, exact: true }).click();
      await page
        .getByLabel(`Custom ${label.toLowerCase()}`, { exact: true })
        .fill(color);
      await page
        .getByRole("button", {
          name: `Apply ${label.toLowerCase()}`,
          exact: true,
        })
        .click();
    }
    for (const level of [1, 2, 3, 4, 5, 6]) {
      await page.getByLabel("Paragraph or heading").selectOption(String(level));
      assert.equal(
        await page.locator(`.tiptap h${level}`).textContent(),
        "Hello world",
      );
    }
    await page.getByLabel("Paragraph or heading").selectOption("paragraph");
    await page
      .getByRole("button", { name: "Text alignment", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Align center", exact: true })
      .click();
    await page.getByRole("button", { name: "Link", exact: true }).click();
    await page
      .getByLabel("Link URL", { exact: true })
      .fill("https://example.com/guide");
    await page.getByRole("button", { name: "Apply link", exact: true }).click();
    await page
      .getByLabel("Article content", { exact: true })
      .press("ControlOrMeta+i");
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await page.getByRole("button", { name: "Redo", exact: true }).click();
    assert.equal(
      await page.locator(".tiptap strong").textContent(),
      "Hello world",
    );
    await page
      .getByLabel("Article content", { exact: true })
      .press("ArrowRight");
    await page.getByLabel("Article content", { exact: true }).press("Enter");
    await page
      .getByRole("button", { name: "Insert image", exact: true })
      .click();
    await page.locator("input[type=file]").setInputFiles({
      name: "diagram.png",
      mimeType: "image/png",
      buffer: await page.screenshot(),
    });
    await page
      .getByRole("button", { name: "Upload image", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Select image", exact: true })
      .click();
    assert.equal(
      await page.locator(".tiptap img").getAttribute("data-media-id"),
      asset.id,
    );
    page.once("dialog", (d) => d.dismiss());
    await page.getByRole("link", { name: "All blogs", exact: true }).click();
    assert.ok(page.url().endsWith("/admin/blogs/new"));
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await page.waitForFunction(
      () => document.querySelector(".admin-notice")?.textContent,
    );
    assert.deepEqual(
      await page.locator(".admin-notice.error").allTextContents(),
      [],
    );
    await page.getByRole("status").filter({ hasText: "Blog saved." }).waitFor();
    assert.equal(writes.length, 1);
    assert.equal(writes[0].content, undefined);
    assert.equal(writes[0].content_format, "tiptap_json_v1");
    const json = writes[0].content_json;
    assert.equal(json.type, "doc");
    const serialized = JSON.stringify(json);
    const textNode = json.content[0].content.find(
      (node) => node.type === "text",
    );
    assert.equal(textNode.text, "Hello world");
    assert.equal(
      textNode.marks.find((mark) => mark.type === "textStyle").attrs.color,
      "#2a68e1",
    );
    assert.equal(
      textNode.marks.find((mark) => mark.type === "highlight").attrs.color,
      "#ffdd00",
    );
    assert.equal(json.content[0].attrs.textAlign, "center");
    for (const type of [
      "italic",
      "link",
      "bold",
      "underline",
      "strike",
      "textStyle",
      "highlight",
    ])
      assert.ok(
        serialized.includes(`"type":"${type}"`),
        `${type} missing from ${serialized}`,
      );
    assert.ok(serialized.includes(asset.id));
    assert.ok(serialized.includes(asset.secure_url));
    assert.equal(writes[0].status, undefined);
    assert.equal(writes[0].category_id, category.id);
    await page.waitForFunction(() =>
      document
        .querySelector(".tiptap img")
        ?.getAttribute("src")
        ?.endsWith("canonical.png"),
    );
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

test("Rich public rendering retains headings, marks, tables and canonical images without executing text or unsafe nodes", async () => {
  const server = await blogServer({ rich: true });
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
    await page.goto(server.origin + "/blogs/backend-article");
    assert.equal(
      await page.locator(".rich-content h1").textContent(),
      "Rich heading",
    );
    for (const selector of ["strong", "em", "u", "s", "mark", "table"])
      assert.equal(await page.locator(".rich-content " + selector).count(), 1);
    assert.equal(
      await page.locator(".rich-content img").getAttribute("src"),
      "https://res.cloudinary.com/test/image/upload/diagram.png",
    );
    assert.equal(await page.locator(".rich-content script").count(), 0);
    assert.equal(
      await page.locator(".rich-content col").evaluate((el) => el.style.width),
      "240px",
    );
    assert.ok(
      (await page.locator(".rich-content").textContent()).includes(
        "<script>alert(1)</script>",
      ),
    );
    assert.equal(
      await page.locator(".rich-content a").getAttribute("rel"),
      "noopener noreferrer",
    );
    assert.ok(await page.locator('.toc-link[href="#section-0"]').count());
    await page.goto(server.origin + "/blogs/unsafe-article");
    assert.ok(
      (await page.locator("p[role=alert]").textContent()).includes("safely"),
    );
    assert.equal(await page.locator('a[href^="javascript:"]').count(), 0);
  } finally {
    await browser?.close();
    await server.close();
  }
});

test("Legacy Markdown edits stay Markdown; conversion requires preview and explicit application", async () => {
  const server = await blogServer();
  let browser;
  const writes = [];
  const id = "44444444-4444-4444-8444-444444444444";
  const category = {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Engineering",
    slug: "engineering",
  };
  let saved = {
    id,
    title: "Legacy",
    slug: "legacy",
    excerpt: "Legacy article",
    content_format: "markdown",
    content: "# Original\n\n**Bold text**",
    category_id: category.id,
    cover_image_id: null,
    og_image_id: null,
    is_featured: false,
    seo_title: "",
    seo_description: "",
    status: "draft",
    published_at: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      extraHTTPHeaders: { Cookie: "__Host-grosbyte_admin=test-session" },
    });
    const page = await context.newPage();
    await page.route("**/api/backend/**", async (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname;
      let data;
      if (path.endsWith("/auth/me"))
        data = { id, email: "test@example.com", is_active: true };
      else if (path.endsWith("/admin/blog/categories")) data = [category];
      else if (path.endsWith("/admin/blogs/" + id)) {
        if (req.method() === "PATCH") {
          const input = req.postDataJSON();
          writes.push(input);
          const original = saved.content;
          saved = { ...saved, ...input };
          if (input.content_format === "tiptap_json_v1") {
            saved.original_markdown = original;
            delete saved.content;
          }
        }
        data = saved;
      } else
        return route.fulfill({
          status: 404,
          json: { error: { message: "Missing" } },
        });
      await route.fulfill({ json: { data } });
    });
    await page.goto(server.origin + "/admin/blogs/" + id + "/edit");
    const source =
      "# Edited\n\n**Bold text**\n\n<script>alert(1)</script>\n\n```js\nconst x = 1;\n```";
    await page.getByLabel("Article content", { exact: true }).fill(source);
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await page.getByRole("status").filter({ hasText: "Blog saved." }).waitFor();
    assert.equal(writes[0].content, source);
    assert.equal(writes[0].content_format, "markdown");
    assert.equal(writes[0].content_json, undefined);
    await page
      .getByRole("button", { name: "Preview rich-text conversion" })
      .click();
    await page
      .getByRole("button", { name: "Keep Markdown", exact: true })
      .click();
    assert.equal(
      await page.getByLabel("Article content", { exact: true }).inputValue(),
      source,
    );
    assert.equal(writes.length, 1);
    await page
      .getByRole("button", { name: "Preview rich-text conversion" })
      .click();
    await page
      .getByRole("button", { name: "Apply rich-text conversion" })
      .click();
    assert.equal(writes.length, 1);
    await page.locator(".tiptap").waitFor();
    assert.equal(await page.locator(".tiptap h1").textContent(), "Edited");
    assert.equal(
      await page.locator(".tiptap strong").textContent(),
      "Bold text",
    );
    assert.equal(await page.locator(".tiptap script").count(), 0);
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await page
      .getByText("Original Markdown (read-only)", { exact: true })
      .waitFor();
    assert.equal(writes[1].content, undefined);
    assert.equal(writes[1].content_format, "tiptap_json_v1");
    assert.equal(typeof writes[1].content_json, "object");
    assert.equal(writes[1].original_markdown, undefined);
    await page.reload();
    await page.locator(".tiptap").waitFor();
    assert.equal(await page.locator(".tiptap h1").textContent(), "Edited");
  } finally {
    await browser?.close();
    await server.close();
  }
});

test("Password recovery uses fixed-account request and validates passwords before completion", async () => {
  const server = await blogServer();
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    const calls = [];
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
    await page.route("**/api/backend/auth/password/reset/**", async (route) => {
      calls.push({
        url: route.request().url(),
        body: route.request().postDataJSON(),
      });
      await route.fulfill({
        json: {
          data: route.request().url().endsWith("request")
            ? {
                challenge_id: "11111111-1111-4111-8111-111111111111",
                retry_after: 60,
              }
            : { message: "Password updated" },
        },
      });
    });
    await page.goto(server.origin + "/admin/forgot-password");
    await page.getByRole("button", { name: "Send verification code" }).click();
    await page.getByLabel("Verification code").fill("012345");
    assert.deepEqual(calls[0].body, {});
    await page
      .getByLabel("New password", { exact: true })
      .fill("a secure password");
    await page
      .getByLabel("Confirm password", { exact: true })
      .fill("wrong password");
    await page.getByRole("button", { name: "Update password" }).click();
    await page
      .getByText("Passwords must match and contain 12–72 UTF-8 bytes.")
      .waitFor();
    assert.equal(calls.length, 1);
    await page
      .getByRole("button", { name: "Show new password", exact: true })
      .click();
    assert.equal(
      await page
        .getByLabel("New password", { exact: true })
        .getAttribute("type"),
      "text",
    );
    await page
      .getByLabel("Confirm password", { exact: true })
      .fill("a secure password");
    await page.getByRole("button", { name: "Update password" }).click();
    await page.waitForURL("**/admin/login");
    assert.deepEqual(calls[1].body, {
      challenge_id: "11111111-1111-4111-8111-111111111111",
      code: "012345",
      new_password: "a secure password",
      confirmation: "a secure password",
    });
  } finally {
    await browser?.close();
    await server.close();
  }
});

test("Authenticated password change verifies current password and keeps the resend cooldown", async () => {
  const server = await blogServer();
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      extraHTTPHeaders: { Cookie: "__Host-grosbyte_admin=test-session" },
    });
    const page = await context.newPage();
    let body;
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
    await page.route(
      "**/api/backend/admin/security/password/request",
      async (route) => {
        body = route.request().postDataJSON();
        assert.equal(route.request().headers()["x-csrf-protection"], "1");
        await route.fulfill({
          json: {
            data: {
              challenge_id: "11111111-1111-4111-8111-111111111111",
              retry_after: 60,
            },
          },
        });
      },
    );
    await page.goto(server.origin + "/admin/security");
    await page
      .getByLabel("Current password", { exact: true })
      .fill("current secure password");
    await page.getByRole("button", { name: "Send verification code" }).click();
    await page.getByLabel("Verification code").waitFor();
    assert.deepEqual(body, { current_password: "current secure password" });
    assert.equal(
      await page.getByLabel("Current password", { exact: true }).inputValue(),
      "",
    );
    assert.equal(
      await page
        .getByRole("button", { name: /Resend available in/ })
        .isDisabled(),
      true,
    );
    assert.equal(await page.evaluate(() => localStorage.length), 0);
  } finally {
    await browser?.close();
    await server.close();
  }
});
