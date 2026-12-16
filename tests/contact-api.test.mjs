import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
const require = createRequire(import.meta.url);
export function loadApi({
  configured = true,
  status = 201,
  throws = false,
  production = false,
  companyOs = false,
  responseBody,
  cookies = [],
} = {}) {
  const calls = [];
  const cache = new Map();
  function load(file) {
    file = path.normalize(file);
    if (cache.has(file)) return cache.get(file);
    const mod = { exports: {} };
    const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText;
    vm.runInNewContext(
      code,
      {
        module: mod,
        exports: mod.exports,
        require: (name) =>
          name.startsWith("@/")
            ? load(`src/${name.slice(2)}.ts`)
            : require(name),
        Request,
        Response,
        Headers,
        Buffer,
        AbortSignal,
        URL,
        Date,
        console: { error() {}, warn() {} },
        process: {
          env: configured
            ? {
                API_BASE_URL: companyOs
                  ? "https://company-os-api.example.com/api/v1"
                  : "http://backend:8080/api/v1",
                COMPANY_OS_ADMIN_URL: companyOs
                  ? "https://company-os.example.com/website"
                  : undefined,
                FRONTEND_URL: "https://grosbyte.com",
                NODE_ENV: production ? "production" : "test",
              }
            : {},
        },
        fetch: async (url, options) => {
          calls.push({ url, options });
          if (throws) throw new Error("Offline");
          const headers = new Headers({ "Content-Type": "application/json" });
          for (const value of cookies) headers.append("Set-Cookie", value);
          if (status === 429) headers.set("Retry-After", "60");
          return new Response(
            JSON.stringify(
              responseBody ??
                (status < 400
                  ? { data: { message: "Received" } }
                  : {
                      error: { code: "test_error", message: "Backend error" },
                    }),
            ),
            { status, headers },
          );
        },
      },
      { filename: file },
    );
    cache.set(file, mod.exports);
    return mod.exports;
  }
  return {
    POST: load("src/app/api/contact/route.ts").POST,
    proxy: load("src/lib/api/proxy.ts").proxy,
    calls,
  };
}
const valid = () => ({
  name: "Test Person",
  email: "person@example.com",
  phone: "+977 9800000000",
  company: "Example & Co",
  service: "Custom Software Development",
  message: "We need an internal reporting tool.",
  budget: "USD 5,000",
  website: "",
});
function request(payload, headers = {}) {
  return new Request("https://grosbyte.com/api/contact", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://grosbyte.com",
      "X-CSRF-Protection": "1",
      ...headers,
    },
    body: typeof payload === "string" ? payload : JSON.stringify(payload),
  });
}
test("maps the existing form to the backend contract without sending private fields", async () => {
  const { POST, calls } = loadApi();
  assert.equal(
    (
      await POST(
        request({
          ...valid(),
          admin_notes: "untrusted",
          submissionId: "legacy",
        }),
      )
    ).status,
    201,
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "http://backend:8080/api/v1/contact");
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.full_name, "Test Person");
  assert.equal(body.company_name, "Example & Co");
  assert.equal(body.project_description, valid().message);
  assert.equal(body.admin_notes, undefined);
  assert.equal(body.submissionId, undefined);
  assert.equal(calls[0].options.headers.get("Origin"), "https://grosbyte.com");
  assert.equal(calls[0].options.headers.get("X-CSRF-Protection"), "1");
});
test("validates required and optional fields before forwarding", async () => {
  const { POST, calls } = loadApi();
  for (const [field, value] of Object.entries({
    name: "x",
    email: "bad",
    phone: "not a phone",
    company: "x".repeat(151),
    service: "Not a service",
    message: "short",
    budget: "x".repeat(101),
  })) {
    const response = await POST(request({ ...valid(), [field]: value }));
    assert.equal(response.status, 400);
    assert.ok((await response.json()).errors[field]);
  }
  assert.equal(calls.length, 0);
});
test("rejects malformed, null, array, oversized and non-JSON requests", async () => {
  const { POST } = loadApi();
  for (const body of ["{bad", "null", "[]"])
    assert.equal((await POST(request(body))).status, 400);
  assert.equal((await POST(request("x".repeat(65537)))).status, 413);
  assert.equal(
    (await POST(request(valid(), { "Content-Type": "text/plain" }))).status,
    415,
  );
});
test("requires configured exact origin and CSRF header, including behind a proxy", async () => {
  const { POST, calls } = loadApi();
  for (const headers of [
    { Origin: "https://foreign.example" },
    { "X-CSRF-Protection": "" },
    { Origin: "" },
  ])
    assert.equal((await POST(request(valid(), headers))).status, 403);
  assert.equal(calls.length, 0);
  assert.equal(
    (await POST(request(valid(), { Host: "internal:3000" }))).status,
    201,
  );
});
test("passes honeypot through for backend's silent-success handling", async () => {
  const { POST, calls } = loadApi();
  assert.equal(
    (await POST(request({ ...valid(), website: "spam.example" }))).status,
    201,
  );
  assert.equal(JSON.parse(calls[0].options.body).website, "spam.example");
});
test("propagates backend failures and retry advice without fake success", async () => {
  for (const status of [400, 401, 403, 404, 409, 413, 429, 500, 503]) {
    const { POST } = loadApi({ status });
    const response = await POST(request(valid()));
    assert.equal(response.status, status);
    assert.equal((await response.json()).message, "Backend error");
    if (status === 429) assert.equal(response.headers.get("Retry-After"), "60");
  }
  assert.equal(
    (await loadApi({ configured: false }).POST(request(valid()))).status,
    503,
  );
  assert.equal(
    (await loadApi({ throws: true }).POST(request(valid()))).status,
    502,
  );
});
test("proxy only forwards the correct session cookie and preserves HttpOnly Set-Cookie", async () => {
  for (const production of [false, true]) {
    const name = production ? "__Host-grosbyte_admin" : "grosbyte_admin";
    const value = `${name}=session; Path=/; HttpOnly; SameSite=Lax${production ? "; Secure" : ""}`;
    const { proxy, calls } = loadApi({
      production,
      status: 200,
      cookies: [value, "other=value; Path=/; HttpOnly"],
    });
    const response = await proxy(
      new Request("https://grosbyte.com/api/backend/auth/me", {
        headers: { Cookie: `tracking=secret; ${name}=session; other=hidden` },
      }),
      "auth/me",
    );
    assert.equal(calls[0].options.headers.get("Cookie"), `${name}=session`);
    assert.deepEqual(response.headers.getSetCookie(), [value]);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
  }
});
test("proxy rejects unsupported APIs and mutation CSRF before fetching", async () => {
  const { proxy, calls } = loadApi();
  assert.equal(
    (
      await proxy(
        new Request("https://grosbyte.com/api/backend/admin/users"),
        "admin/users",
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await proxy(
        new Request("https://grosbyte.com/api/backend/auth/logout", {
          method: "POST",
        }),
        "auth/logout",
      )
    ).status,
    403,
  );
  assert.equal(calls.length, 0);
});
test("logout propagates cookie deletion and no credentials are returned in payload", async () => {
  const cookie = "grosbyte_admin=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax";
  const { proxy } = loadApi({
    status: 200,
    cookies: [cookie],
    responseBody: { data: { message: "Logged out" } },
  });
  const response = await proxy(request({}), "auth/logout");
  assert.equal(response.headers.get("Set-Cookie"), cookie);
  assert.deepEqual(await response.json(), { data: { message: "Logged out" } });
});
test("bounds multipart upload streams and preserves request boundaries", async () => {
  const { proxy, calls } = loadApi();
  const req = new Request("https://grosbyte.com/api/backend/admin/media", {
    method: "POST",
    headers: {
      Origin: "https://grosbyte.com",
      "X-CSRF-Protection": "1",
      "Content-Type": "multipart/form-data; boundary=test",
    },
    body: "--test--",
  });
  assert.equal((await proxy(req, "admin/media")).status, 201);
  assert.equal(
    calls[0].options.headers.get("Content-Type"),
    "multipart/form-data; boundary=test",
  );
  const large = new Request(req.url, {
    method: "POST",
    headers: req.headers,
    body: "x".repeat(5308417),
  });
  assert.equal((await proxy(large, "admin/media")).status, 413);
});

test("Only blog create/PATCH accepts 512 KiB; other admin JSON remains 64 KiB", async () => {
  const { proxy, calls } = loadApi();
  const id = "44444444-4444-4444-8444-444444444444";
  for (const [endpoint, method, bytes, expected] of [
    ["admin/blogs", "POST", 100000, 201],
    [`admin/blogs/${id}`, "PATCH", 524288, 201],
    ["admin/blogs", "POST", 524289, 413],
    ["admin/blog/categories", "POST", 65537, 413],
    ["admin/settings", "PATCH", 65537, 413],
    [`admin/blogs/${id}/publish`, "POST", 65537, 413],
  ]) {
    const result = await proxy(
      new Request("https://grosbyte.com/api/backend/" + endpoint, {
        method,
        headers: {
          Origin: "https://grosbyte.com",
          "X-CSRF-Protection": "1",
          "Content-Type": "application/json",
        },
        body: "x".repeat(bytes),
      }),
      endpoint,
    );
    assert.equal(result.status, expected, endpoint + " " + bytes);
  }
  assert.equal(calls.length, 2);
});

test("Company OS cutover forwards enquiries once and blocks legacy administration", async () => {
  const { POST, proxy, calls } = loadApi({ companyOs: true });
  const received = await POST(
    request(valid(), { Cookie: "grosbyte_admin=old-cookie" }),
  );
  assert.equal(received.status, 201);
  assert.equal(calls.length, 1);
  assert.equal(
    calls[0].url,
    "https://company-os-api.example.com/api/v1/contact",
  );
  assert.equal(calls[0].options.headers.get("Cookie"), null);
  for (const path of ["auth/login", "admin/settings", "admin/blogs"]) {
    const response = await proxy(
      new Request("https://grosbyte.com/api/backend/" + path, {
        method: path === "auth/login" ? "POST" : "GET",
        headers: { Cookie: "grosbyte_admin=old-cookie" },
      }),
      path,
    );
    assert.equal(response.status, 404);
  }
  assert.equal(calls.length, 1);
});
