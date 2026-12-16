import { NextResponse, type NextRequest } from "next/server";
import { apiEnv, companyOsAdminUrl } from "@/lib/env";

const dashboardSections: Record<string, string> = {
  categories: "categories",
  media: "media",
  enquiries: "enquiries",
  settings: "settings",
  "settings/seo": "seo",
  "settings/seo/pages": "seo",
};

function adminDestination(base: URL, pathname: string) {
  const section = pathname.replace(/^\/admin\/?/, "").replace(/\/$/, "");
  const page = Object.hasOwn(dashboardSections, section)
    ? dashboardSections[section]
    : section.startsWith("enquiries/")
      ? "enquiries"
      : undefined;
  if (page) base.pathname += "/" + page;
  return base;
}

function unavailable() {
  return new NextResponse("Website service temporarily unavailable.", {
    status: 503,
    headers: { "Cache-Control": "no-store", "Retry-After": "30" },
  });
}

export async function proxy(request: NextRequest) {
  const dashboard = companyOsAdminUrl();
  if (!dashboard) return NextResponse.next();

  const path = request.nextUrl.pathname;
  if (path === "/admin" || path.startsWith("/admin/")) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new NextResponse("Website administration has moved.", {
        status: 405,
      });
    }
    return NextResponse.redirect(adminDestination(dashboard, path), {
      status: 307,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const slug = path.split("/").at(-1) ?? "";
  const missing = () =>
    NextResponse.rewrite(new URL("/404", request.url), {
      status: 404,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
  if (
    slug === "featured" ||
    slug.length > 200 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  )
    return missing();

  try {
    // Resolve missing and unpublished posts before Next.js starts streaming.
    const response = await fetch(apiEnv().base + "/blogs/" + slug, {
      method: "HEAD",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(4000),
    });
    if (response.status === 404) return missing();
    return response.ok ? NextResponse.next() : unavailable();
  } catch {
    return unavailable();
  }
}

export const config = { matcher: ["/admin/:path*", "/blogs/:slug"] };
