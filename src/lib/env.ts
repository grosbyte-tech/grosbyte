/**
 * Application environment configuration and runtime validation.
 * Uses plain TypeScript assertions (no external runtime schema dependencies).
 */

export interface ClientEnv {
  NEXT_PUBLIC_SITE_URL: string;
  NEXT_PUBLIC_CDN_URL?: string;
  NEXT_PUBLIC_VIDEO_CDN_URL?: string;
}

export const clientEnv: ClientEnv = {
  NEXT_PUBLIC_SITE_URL:
    process.env.NEXT_PUBLIC_SITE_URL || "https://grosbyte.com",
  NEXT_PUBLIC_CDN_URL: process.env.NEXT_PUBLIC_CDN_URL,
  NEXT_PUBLIC_VIDEO_CDN_URL: process.env.NEXT_PUBLIC_VIDEO_CDN_URL,
};

/** Server-only API configuration; never serialize this into client props. */
export function apiEnv() {
  const base = process.env.API_BASE_URL;
  const origin = process.env.FRONTEND_URL;
  if (!base || !origin)
    throw new Error("API_BASE_URL and FRONTEND_URL are required.");
  const api = new URL(base);
  const frontend = new URL(origin);
  const production = process.env.NODE_ENV === "production";
  if (
    !["http:", "https:"].includes(api.protocol) ||
    api.username ||
    api.password ||
    api.search ||
    api.hash ||
    api.pathname.replace(/\/$/, "") !== "/api/v1"
  )
    throw new Error("API_BASE_URL must be an HTTP(S) URL ending in /api/v1.");
  if (
    frontend.origin !== origin ||
    frontend.username ||
    frontend.password ||
    !["http:", "https:"].includes(frontend.protocol) ||
    (production && frontend.protocol !== "https:")
  )
    throw new Error(
      "FRONTEND_URL must be the exact public origin (HTTPS in production).",
    );
  return {
    base: base.replace(/\/$/, ""),
    origin,
    cookieName: production ? "__Host-grosbyte_admin" : "grosbyte_admin",
  };
}
export function hasApiConfiguration() {
  return Boolean(process.env.API_BASE_URL);
}

// Set at the same time as API_BASE_URL is switched to Company OS.
export function companyOsAdminUrl(): URL | undefined {
  const value = process.env.COMPANY_OS_ADMIN_URL?.trim();
  if (!value) return undefined;
  const url = new URL(value);
  const localHttp =
    url.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !localHttp) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname.replace(/\/$/, "") !== "/website"
  ) {
    throw new Error(
      "COMPANY_OS_ADMIN_URL must be the Company OS website dashboard URL ending in /website.",
    );
  }
  url.pathname = "/website";
  return url;
}
