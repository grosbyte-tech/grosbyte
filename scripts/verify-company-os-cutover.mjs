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

  console.log("Production routing and Company OS database checks passed.");
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Cutover verification failed.",
  );
  process.exitCode = 1;
}
