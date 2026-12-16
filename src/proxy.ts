import { NextResponse, type NextRequest } from "next/server";
import { websiteApiBase } from "@/lib/env";

function unavailable() {
  return new NextResponse("Blog temporarily unavailable.", {
    status: 503,
    headers: { "Cache-Control": "no-store", "Retry-After": "30" },
  });
}

export async function proxy(request: NextRequest) {
  const api = websiteApiBase();
  if (!api) return NextResponse.next();
  const slug = request.nextUrl.pathname.split("/").at(-1) ?? "";
  const missing = () =>
    NextResponse.rewrite(new URL("/404", request.url), {
      status: 404,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
  if (
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    slug.length > 200 ||
    slug === "featured"
  )
    return missing();
  try {
    // Resolve existence before React starts streaming, so drafts get an HTTP 404.
    const response = await fetch(new URL("blogs/" + slug, api), {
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

export const config = { matcher: "/blogs/:slug" };
