import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import ts from "typescript";
function modules({ status = 200, data = {}, server = false } = {}) {
  const calls = [];
  const redirects = [];
  const cache = new Map();
  function load(file) {
    file = path.normalize(file);
    if (cache.has(file)) return cache.get(file);
    const mod = { exports: {} };
    vm.runInNewContext(
      ts.transpileModule(fs.readFileSync(file, "utf8"), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      }).outputText,
      {
        module: mod,
        exports: mod.exports,
        require: (name) =>
          name === "server-only"
            ? {}
            : name === "react"
              ? { cache: (fn) => fn }
              : name === "next/navigation"
                ? {
                    redirect: (url) => {
                      throw new Error(`REDIRECT ${url}`);
                    },
                  }
                : name === "next/headers"
                  ? {
                      cookies: async () => ({
                        get: () =>
                          data.cookie ? { value: data.cookie } : undefined,
                      }),
                    }
                  : name.startsWith("@/")
                    ? load(`src/${name.slice(2)}.ts`)
                    : load(path.join(path.dirname(file), name + ".ts")),
        Headers,
        FormData,
        Response,
        Request,
        URL,
        URLSearchParams,
        TextEncoder,
        AbortSignal,
        console: { warn() {} },
        process: {
          env: {
            API_BASE_URL: "http://backend:8080/api/v1",
            FRONTEND_URL: "https://grosbyte.com",
            NODE_ENV: "production",
          },
        },
        window: server
          ? undefined
          : { location: { replace: (url) => redirects.push(url) } },
        fetch: async (url, options) => {
          calls.push({ url, options });
          return new Response(
            JSON.stringify(
              status < 400
                ? { data }
                : {
                    error: {
                      code: "test",
                      message: "Backend rejected request",
                    },
                  },
            ),
            { status },
          );
        },
      },
      { filename: file },
    );
    cache.set(file, mod.exports);
    return mod.exports;
  }
  return { load, calls, redirects };
}
test("settings PATCH preserves omitted fields, false and null; page SEO supports PUT and reset", async () => {
  const { load, calls } = modules();
  const { settings } = load("src/lib/api/settings.ts");
  await settings.update({ robots_index: false, logo_id: null });
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    robots_index: false,
    logo_id: null,
  });
  assert.equal(calls[0].options.method, "PATCH");
  await settings.savePage("about", {
    title: "About",
    robots_follow: false,
    og_image_id: null,
  });
  assert.equal(calls[1].url, "/api/backend/admin/seo/pages/about");
  assert.equal(calls[1].options.method, "PUT");
  await settings.resetPage("about");
  assert.equal(calls[2].options.method, "DELETE");
  for (const call of calls) {
    assert.equal(call.options.credentials, "include");
    assert.equal(call.options.headers.get("X-CSRF-Protection"), "1");
  }
});
test("enquiry CRUD and pagination/search use documented methods and fields", async () => {
  const { load, calls } = modules();
  const { contacts } = load("src/lib/api/contacts.ts");
  await contacts.list(2, "A&B");
  await contacts.get("record");
  await contacts.create({
    full_name: "Test",
    email: "test@example.com",
    project_description: "Project",
  });
  await contacts.update("record", { admin_notes: "Private" });
  await contacts.remove("record");
  assert.equal(
    new URL(calls[0].url, "https://site.test").searchParams.get("search"),
    "A&B",
  );
  assert.deepEqual(
    calls.map((c) => c.options.method),
    ["GET", "GET", "POST", "PATCH", "DELETE"],
  );
  assert.deepEqual(JSON.parse(calls[3].options.body), {
    admin_notes: "Private",
  });
});
test("media preserves multipart boundary generation and uses alt-text-only PATCH", async () => {
  const { load, calls } = modules();
  const { media } = load("src/lib/api/media.ts");
  await media.upload(
    new File(["test"], "image.png", { type: "image/png" }),
    "Descriptive alt",
  );
  assert.equal(calls[0].options.headers.get("Content-Type"), null);
  assert.equal(calls[0].options.body.get("alt_text"), "Descriptive alt");
  await media.update("id", "New alt");
  assert.deepEqual(JSON.parse(calls[1].options.body), { alt_text: "New alt" });
  await media.remove("id");
  assert.equal(calls[2].options.method, "DELETE");
});
test("401 expiry redirects protected requests but wrong login credentials stay on login", async () => {
  const { load, redirects } = modules({ status: 401 });
  const { auth } = load("src/lib/api/auth.ts");
  await assert.rejects(auth.me());
  assert.deepEqual(redirects, ["/admin/login?expired=1"]);
  await assert.rejects(auth.login("test@example.com", "wrong"));
  assert.equal(redirects.length, 1);
});
test("server protection redirects absent and expired cookies; forwards cookie for active admin", async () => {
  const absent = modules({ server: true });
  await assert.rejects(
    absent.load("src/lib/api/server-auth.ts").requireAdmin(),
    /REDIRECT \/admin\/login/,
  );
  assert.equal(absent.calls.length, 0);
  const expired = modules({
    server: true,
    status: 401,
    data: { cookie: "expired" },
  });
  await assert.rejects(
    expired.load("src/lib/api/server-auth.ts").requireAdmin(),
    /expired=1/,
  );
  const active = modules({
    server: true,
    data: { cookie: "active", email: "admin@example.com" },
  });
  const user = await active.load("src/lib/api/server-auth.ts").requireAdmin();
  assert.equal(user.email, "admin@example.com");
  assert.equal(
    active.calls[0].options.headers.Cookie,
    "__Host-grosbyte_admin=active",
  );
  assert.equal(active.calls[0].options.cache, "no-store");
});
test("resolved page SEO applies template only once and normalizes redirect aliases", async () => {
  const { load } = modules({
    server: true,
    data: {
      title: "Software | Grosbyte",
      meta_description: "Page description",
      canonical_url:
        "https://grosbyte.com/services/custom-software-development",
      og_title: "Sharing title",
      og_description: "Sharing description",
      og_image_url: "https://res.cloudinary.com/test/image.png",
      robots_index: false,
      robots_follow: false,
      twitter_card: "summary",
      locale: "en_US",
    },
  });
  const metadata = await load("src/lib/api/public.ts").publicMetadata(
    "service-custom-software-development",
    {},
  );
  assert.equal(metadata.title.absolute, "Software | Grosbyte");
  assert.equal(
    metadata.alternates.canonical,
    "https://grosbyte.com/custom-software-development",
  );
  assert.equal(metadata.robots.index, false);
  assert.equal(metadata.twitter.card, "summary");
});
test("public SEO failure retains existing metadata instead of inventing live content", async () => {
  const { load } = modules({ status: 503, server: true });
  const fallback = { title: "Existing site title" };
  assert.equal(
    await load("src/lib/api/public.ts").publicMetadata("about", fallback),
    fallback,
  );
});

test("backend legacy image defaults resolve to existing branded assets", async () => {
  const { load } = modules({
    server: true,
    data: {
      title: "Grosbyte",
      canonical_url: "https://grosbyte.com/about",
      og_image_url: "https://grosbyte.com/icons/logo-removebg.png",
    },
  });
  const metadata = await load("src/lib/api/public.ts").publicMetadata(
    "about",
    {},
  );
  assert.equal(
    metadata.openGraph.images[0],
    "https://grosbyte.com/images/brand/og-default.png",
  );
});

test("Blog API uses category slugs, exact write fields, and bodyless lifecycle actions", async () => {
  const { load, calls } = modules();
  const { blogs, categories } = load("src/lib/api/blogs.ts");
  await blogs.list({
    page: 2,
    category: "web-development",
    status: "draft",
    search: "hello world",
  });
  assert.match(calls[0].url, /category=web-development/);
  assert.match(calls[0].url, /status=draft/);
  await blogs.status("11111111-1111-4111-8111-111111111111", true);
  assert.match(calls[1].url, /\/publish$/);
  assert.equal(calls[1].options.body, undefined);
  assert.equal(calls[1].options.headers.get("X-CSRF-Protection"), "1");
  await categories.remove("11111111-1111-4111-8111-111111111111");
  assert.match(calls[2].url, /\/admin\/blog\/categories\//);
});
test("Blog proxy accepts only documented methods and routes", () => {
  const { load } = modules();
  const { allowedEndpoint } = load("src/lib/api/proxy.ts");
  const id = "11111111-1111-4111-8111-111111111111";
  for (const [route, method] of [
    ["admin/blogs", "POST"],
    [`admin/blogs/${id}`, "PATCH"],
    [`admin/blogs/${id}/unpublish`, "POST"],
    ["admin/blog/categories", "GET"],
    [`admin/blog/categories/${id}`, "DELETE"],
    ["blogs/test/related", "GET"],
  ])
    assert.equal(allowedEndpoint(route, method), true);
  assert.equal(allowedEndpoint(`admin/blog/categories/${id}`, "GET"), false);
  assert.equal(allowedEndpoint("blogs/test", "PATCH"), false);
  assert.equal(allowedEndpoint(`admin/blogs/${id}/publish`, "GET"), false);
});

test("Blog validation enforces reserved slugs, required drafts and UTF-8 body limits", () => {
  const { load } = modules();
  const { validateBlog, emptyBlog, blogInput } = load("src/lib/api/blogs.ts");
  const input = {
    ...emptyBlog,
    title: "Title",
    slug: "title",
    excerpt: "Excerpt",
    content_format: "markdown",
    content_json: undefined,
    content: "Content",
    category_id: "22222222-2222-4222-8222-222222222222",
  };
  assert.doesNotThrow(() => validateBlog(input));
  assert.throws(() => validateBlog({ ...input, slug: "featured" }), /reserved/);
  assert.throws(() => validateBlog({ ...input, content: "  " }), /required/);
  assert.doesNotThrow(() =>
    validateBlog({ ...input, content: "漢".repeat(25000) }),
  );
  assert.throws(
    () => validateBlog({ ...input, content: "x".repeat(50001) }),
    /50000/,
  );
  const payload = blogInput({
    ...input,
    status: "published",
    id: "server-controlled",
    category_name: "Joined field",
  });
  assert.equal(payload.status, undefined);
  assert.equal(payload.id, undefined);
  assert.equal(payload.category_name, undefined);
  assert.equal(payload.cover_image_id, null);
});

test("Rich schema rejects unsafe or unsupported content and enforces limits", () => {
  const { load } = modules();
  const { validateRichDocument, safeRichLink, normalizeColor } = load(
    "src/lib/blogs/rich-text.ts",
  );
  const doc = (node) => ({ type: "doc", content: [node] });
  const para = (text, marks) => ({
    type: "paragraph",
    content: [{ type: "text", text, marks }],
  });
  assert.doesNotThrow(() =>
    validateRichDocument(
      doc(
        para("<script>alert(1)</script>", [
          { type: "underline" },
          { type: "textStyle", attrs: { color: "#123456" } },
        ]),
      ),
    ),
  );
  for (const value of [
    "javascript:alert(1)",
    "data:text/html,test",
    "https://user:pass@example.com",
    "//example.com",
    "/test%0a",
    "mailto:test@example.com?subject=test",
    "/test\\path",
  ])
    assert.equal(safeRichLink(value), false, value);
  assert.equal(normalizeColor("rgb(42, 104, 225)"), "#2a68e1");
  assert.throws(
    () => validateRichDocument(doc({ type: "script" })),
    /unsupported|nesting/,
  );
  assert.throws(
    () =>
      validateRichDocument(
        doc(para("text", [{ type: "textStyle", attrs: { fontSize: "99px" } }])),
      ),
    /unsupported/,
  );
  assert.throws(
    () =>
      validateRichDocument(
        doc({ type: "image", attrs: { src: "https://example.com/image.png" } }),
      ),
    /Media Library/,
  );
  assert.throws(
    () => validateRichDocument(doc({ type: "paragraph" })),
    /enter text/,
  );
  assert.throws(
    () => validateRichDocument(doc(para("x".repeat(100001)))),
    /text/,
  );
  assert.throws(
    () =>
      validateRichDocument(
        doc({
          type: "heading",
          attrs: { level: 7 },
          content: [{ type: "text", text: "Heading" }],
        }),
      ),
    /heading/,
  );
});
test("Rich payload stores objects and excludes Markdown and read-only source", () => {
  const { load } = modules();
  const { blogInput, emptyBlog, validateBlog } = load("src/lib/api/blogs.ts");
  const doc = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "Rich article" }] },
    ],
  };
  const payload = blogInput({
    ...emptyBlog,
    title: "Title",
    slug: "title",
    excerpt: "Excerpt",
    category_id: "22222222-2222-4222-8222-222222222222",
    content_json: doc,
    content: "old",
    original_markdown: "old",
  });
  assert.equal(payload.content, undefined);
  assert.equal(payload.original_markdown, undefined);
  assert.equal(payload.content_json, doc);
  assert.doesNotThrow(() => validateBlog(payload));
});
