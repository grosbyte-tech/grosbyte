import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import ts from "typescript";

const require = createRequire(import.meta.url);
function loadApi({
  configured = true,
  websiteApi,
  responseBody = { data: [] },
  responseHeaders,
  providerStatus = 200,
  throws = false,
} = {}) {
  const calls = [];
  const cache = new Map();
  function load(path) {
    if (cache.has(path)) return cache.get(path);
    const mod = { exports: {} };
    const code = ts.transpileModule(fs.readFileSync(path, "utf8"), {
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
          name === "@/lib/contact" || name === "@/lib/contact/contact"
            ? load("src/lib/contact/contact.ts")
            : name === "./service-options" ||
                name === "@/lib/services/service-options"
              ? load("src/lib/services/service-options.ts")
              : name === "@/lib/env"
                ? load("src/lib/env.ts")
                : require(name),
        Request,
        Response,
        Buffer,
        AbortSignal,
        URL,
        Date,
        console: { error() {} },
        process: {
          env: websiteApi
            ? { GROSBYTE_WEBSITE_API_URL: websiteApi }
            : configured
              ? {
                  RESEND_API_KEY: "test-only",
                  EMAIL_FROM: "test@example.com",
                  CONTACT_EMAIL: "team@example.com",
                }
              : {},
        },
        fetch: async (url, options) => {
          calls.push({ url, options });
          if (throws) throw new Error("Network unavailable");
          return new Response(JSON.stringify(responseBody), {
            status: providerStatus,
            headers: responseHeaders,
          });
        },
      },
      { filename: path },
    );
    cache.set(path, mod.exports);
    return mod.exports;
  }
  return { POST: load("src/app/api/contact/route.ts").POST, calls };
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
  submissionId: randomUUID(),
});
function request(payload, headers = {}) {
  return new Request("https://grosbyte.com/api/contact", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://grosbyte.com",
      ...headers,
    },
    body: typeof payload === "string" ? payload : JSON.stringify(payload),
  });
}

test("accepts an enquiry and sends both escaped emails with optional fields", async () => {
  const { POST, calls } = loadApi();
  const payload = {
    ...valid(),
    name: "<Test Person>",
    message: "<script>alert('test')</script>",
  };
  assert.equal((await POST(request(payload))).status, 200);
  assert.equal(calls.length, 1);
  const batch = JSON.parse(calls[0].options.body);
  assert.equal(batch.length, 2);
  assert.deepEqual(batch[0].to, ["team@example.com"]);
  assert.deepEqual(batch[1].to, [payload.email]);
  assert.equal(batch[0].reply_to, payload.email);
  assert.match(batch[0].html, /&lt;script&gt;/);
  assert.doesNotMatch(batch[0].html, /<script>/);
  assert.match(batch[0].html, /Example &amp; Co/);
  assert.match(batch[0].text, /USD 5,000/);
  assert.equal(calls[0].url, "https://api.resend.com/emails/batch");
  assert.ok(calls[0].options.signal);
  await POST(request(payload));
  assert.equal(
    calls[0].options.headers["Idempotency-Key"],
    calls[1].options.headers["Idempotency-Key"],
  );
});
test("validates every required field and optional field limits", async () => {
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
test("accepts all ten real offerings and omitted optional fields", async () => {
  const titles = [
    ...fs
      .readFileSync("src/lib/services/service-options.ts", "utf8")
      .matchAll(/  "([^"]+)"/g),
  ].map((match) => match[1]);
  assert.equal(titles.length, 10);
  for (const service of titles) {
    const { POST } = loadApi();
    const payload = valid();
    delete payload.phone;
    delete payload.company;
    delete payload.budget;
    assert.equal((await POST(request({ ...payload, service }))).status, 200);
  }
});
test("rejects malformed, null, array, oversized, and non-JSON requests", async () => {
  const { POST, calls } = loadApi();
  for (const payload of ["{bad", "null", "[]"])
    assert.equal((await POST(request(payload))).status, 400);
  assert.equal((await POST(request("x".repeat(24001)))).status, 413);
  assert.equal(
    (await POST(request(valid(), { "content-type": "text/plain" }))).status,
    415,
  );
  assert.equal(calls.length, 0);
});
test("rejects foreign origins, honeypots, invalid IDs, and header injection", async () => {
  const { POST, calls } = loadApi();
  assert.equal(
    (await POST(request(valid(), { origin: "https://unrelated.example" })))
      .status,
    403,
  );
  for (const patch of [
    { website: "spam.example" },
    { submissionId: "invalid" },
    { name: "Name\r\nBcc: test@example.com" },
  ])
    assert.equal((await POST(request({ ...valid(), ...patch }))).status, 400);
  assert.equal(calls.length, 0);
});
test("limits repeated email attempts and provides Retry-After", async () => {
  const { POST, calls } = loadApi();
  for (let i = 0; i < 5; i++)
    assert.equal((await POST(request(valid()))).status, 200);
  const response = await POST(request(valid()));
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "600");
  assert.equal(calls.length, 5);
});
test("reports missing configuration and provider failure without fake success", async () => {
  for (const [options, expected] of [
    [{ configured: false }, 503],
    [{ providerStatus: 422 }, 502],
    [{ throws: true }, 502],
  ]) {
    const { POST } = loadApi(options);
    assert.equal((await POST(request(valid()))).status, expected);
  }
});

test("accepts the public host when Next uses an internal route hostname", async () => {
  const { POST } = loadApi();
  const request = new Request("http://localhost:3100/api/contact", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      host: "127.0.0.1:3100",
      origin: "http://127.0.0.1:3100",
    },
    body: JSON.stringify(valid()),
  });
  assert.equal((await POST(request)).status, 200);
});

test("health check endpoint returns healthy status", async () => {
  const code = ts.transpileModule(
    fs.readFileSync("src/app/api/health/route.ts", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const mod = { exports: {} };
  vm.runInNewContext(code, {
    mod,
    exports: mod.exports,
    Response,
    Date,
  });
  const { GET } = mod.exports;
  const response = GET();
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.status, "healthy");
  assert.ok(data.timestamp);
});

test("validateContactServerEnv raises descriptive error when configuration is missing", () => {
  const code = ts.transpileModule(fs.readFileSync("src/lib/env.ts", "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const mod = { exports: {} };
  vm.runInNewContext(code, {
    module: mod,
    exports: mod.exports,
    process: { env: {} },
  });
  const { validateContactServerEnv } = mod.exports;
  assert.throws(
    () => validateContactServerEnv(),
    /Missing required contact email configuration: RESEND_API_KEY, EMAIL_FROM, CONTACT_EMAIL/,
  );
});

test("Company OS receives exactly one request with the Go-compatible contact fields", async () => {
  const { POST, calls } = loadApi({
    websiteApi: "https://website-api.example.com/api/v1",
    providerStatus: 201,
    responseBody: {
      data: { message: "Thank you. Your enquiry has been received." },
    },
  });
  const payload = valid();
  assert.equal((await POST(request(payload))).status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://website-api.example.com/api/v1/contact");
  assert.equal(calls[0].options.headers.Origin, "https://grosbyte.com");
  assert.equal(calls[0].options.headers["X-CSRF-Protection"], "1");
  assert.equal(calls[0].options.redirect, "error");
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    full_name: payload.name,
    email: payload.email,
    phone: payload.phone,
    company_name: payload.company,
    service_interest: payload.service,
    project_description: payload.message,
    estimated_budget: payload.budget,
  });
});

test("Company OS throttling preserves Retry-After and failed requests make no mail fallback", async () => {
  const api = "https://website-api.example.com/api/v1";
  const limited = loadApi({
    websiteApi: api,
    providerStatus: 429,
    responseHeaders: { "Retry-After": "57" },
  });
  const response = await limited.POST(request(valid()));
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "57");
  assert.equal(limited.calls.length, 1);
  for (const options of [
    { throws: true },
    { providerStatus: 502 },
    { providerStatus: 201 },
  ]) {
    const failed = loadApi({ websiteApi: api, ...options });
    assert.equal((await failed.POST(request(valid()))).status, 502);
    assert.equal(failed.calls.length, 1);
  }
});
