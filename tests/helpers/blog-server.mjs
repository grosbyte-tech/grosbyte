import http from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
export async function blogServer({
  rich = false,
  companyOsAdminUrl = "",
} = {}) {
  const requests = [];
  const item = {
    title: "Backend article",
    slug: "backend-article",
    excerpt: "A published article from the integration test backend.",
    category_name: "Engineering",
    category_slug: "engineering",
    cover_image_url: "",
    cover_image_alt: "",
    published_at: "2026-01-02T12:00:00Z",
    updated_at: "2026-01-03T12:00:00Z",
  };
  const category = {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Engineering",
    slug: "engineering",
    description: "Engineering articles",
    created_at: item.published_at,
    updated_at: item.updated_at,
  };
  const detail = {
    ...item,
    content:
      "## Safe heading\n\n**Bold** and *italic*.\n\n<script>alert(1)</script>\n\n[unsafe](javascript:alert%281%29)\n\n| Name | Value |\n| --- | --- |\n| Test | Works |",
    seo: {
      title: "Backend article | Grosbyte",
      meta_description: item.excerpt,
      canonical_url: "https://grosbyte.com/blogs/backend-article",
      og_title: "Backend article",
      og_description: item.excerpt,
      og_image_url: "https://grosbyte.com/images/brand/og-default.png",
      robots_index: true,
      robots_follow: true,
      twitter_card: "summary_large_image",
      locale: "en_US",
    },
  };
  detail.content_format = "markdown";
  if (rich) {
    delete detail.content;
    detail.content_format = "tiptap_json_v1";
    detail.content_json = {
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 1, textAlign: "center" },
          content: [{ type: "text", text: "Rich heading" }],
        },
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Formatted text",
              marks: [
                { type: "bold" },
                { type: "italic" },
                { type: "underline" },
                { type: "strike" },
                { type: "textStyle", attrs: { color: "#2a68e1" } },
                { type: "highlight", attrs: { color: "#ffff00" } },
              ],
            },
          ],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "<script>alert(1)</script>" }],
        },
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Safe link",
              marks: [
                {
                  type: "link",
                  attrs: { href: "https://example.com", target: "_blank" },
                },
              ],
            },
          ],
        },
        {
          type: "image",
          attrs: {
            mediaId: "33333333-3333-4333-8333-333333333333",
            src: "https://res.cloudinary.com/test/image/upload/diagram.png",
            alt: "Diagram",
          },
        },
        {
          type: "table",
          content: [
            {
              type: "tableRow",
              content: [
                {
                  type: "tableHeader",
                  attrs: { colspan: 1, rowspan: 1, colwidth: [240] },
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Header" }],
                    },
                  ],
                },
              ],
            },
            {
              type: "tableRow",
              content: [
                {
                  type: "tableCell",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "Cell" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
  }
  const backend = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    requests.push({
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      method: req.method,
    });
    if (url.pathname === "/api/v1/blogs/unavailable-article") {
      res.writeHead(503).end();
      return;
    }
    let data;
    if (url.pathname === "/api/v1/auth/me" && req.headers.cookie)
      data = {
        id: "11111111-1111-4111-8111-111111111111",
        email: "test@example.com",
        is_active: true,
      };
    else if (url.pathname === "/api/v1/blog/categories") data = [category];
    else if (url.pathname === "/api/v1/blogs/backend-article") data = detail;
    else if (url.pathname === "/api/v1/blogs/unsafe-article")
      data = {
        ...detail,
        content_format: "tiptap_json_v1",
        content_json: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "unsafe",
                  marks: [
                    { type: "link", attrs: { href: "javascript:alert(1)" } },
                  ],
                },
              ],
            },
          ],
        },
      };
    else if (url.pathname === "/api/v1/blogs/backend-article/related")
      data = { items: [], total: 0, page: 1, page_size: 3 };
    else if (
      ["/api/v1/blogs", "/api/v1/blogs/featured"].includes(url.pathname)
    ) {
      const matches =
        (!url.searchParams.get("category") ||
          url.searchParams.get("category") === "engineering") &&
        (!url.searchParams.get("search") ||
          item.title
            .toLowerCase()
            .includes(url.searchParams.get("search").toLowerCase()));
      const page = Number(url.searchParams.get("page") || 1);
      data = {
        items: matches && page === 1 ? [item] : [],
        total: matches ? 1 : 0,
        page,
        page_size: Number(url.searchParams.get("page_size") || 20),
      };
    }
    if (data) {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ data }));
    } else {
      res.statusCode = 404;
      res.end(
        JSON.stringify({ error: { code: "not_found", message: "Not found" } }),
      );
    }
  });
  backend.listen(0, "127.0.0.1");
  await once(backend, "listening");
  const portServer = http.createServer();
  portServer.listen(0, "127.0.0.1");
  await once(portServer, "listening");
  const port = portServer.address().port;
  await new Promise((r) => portServer.close(r));
  const app = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", String(port)],
    {
      env: {
        ...process.env,
        API_BASE_URL: `http://127.0.0.1:${backend.address().port}/api/v1`,
        FRONTEND_URL: "https://grosbyte.com",
        COMPANY_OS_ADMIN_URL: companyOsAdminUrl,
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let output = "";
  app.stdout.on("data", (v) => (output += v));
  app.stderr.on("data", (v) => (output += v));
  const origin = `http://127.0.0.1:${port}`;
  const close = async () => {
    app.kill();
    backend.closeAllConnections();
    await new Promise((r) => backend.close(r));
  };
  for (let i = 0; i < 150; i++) {
    if (app.exitCode !== null) {
      await close();
      throw new Error(output);
    }
    try {
      const ready = await fetch(`${origin}/api/health`, {
        signal: AbortSignal.timeout(1000),
      });
      if (ready.ok) return { origin, requests, detail, close };
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  await close();
  throw new Error(`Server did not start: ${output}`);
}
