import { apiEnv, companyOsAdminUrl } from "@/lib/env";

export function sessionCookie(header: string | null, name: string) {
  return (
    header
      ?.split(";")
      .map((v) => v.trim())
      .find((v) => v.startsWith(`${name}=`)) ?? ""
  );
}
export function allowedEndpoint(path: string, method: string) {
  if (
    [
      "auth/password/reset/request",
      "auth/password/reset/complete",
      "admin/security/password/request",
      "admin/security/password/complete",
    ].includes(path)
  )
    return method === "POST";
  const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
  if (path === "auth/login" || path === "auth/logout" || path === "contact")
    return method === "POST";
  if (["auth/me", "settings/public", "health", "ready"].includes(path))
    return method === "GET";
  if (path === "admin/settings") return ["GET", "PATCH"].includes(method);
  if (path === "admin/seo/pages") return method === "GET";
  if (/^admin\/seo\/pages\/[a-z-]+$/.test(path))
    return ["PUT", "DELETE"].includes(method);
  if (/^seo\/pages\/[a-z-]+$/.test(path)) return method === "GET";
  if (/^admin\/(enquiries|media)$/.test(path))
    return ["GET", "POST"].includes(method);
  if (new RegExp(`^admin/enquiries/${uuid}$`).test(path))
    return ["GET", "PATCH", "DELETE"].includes(method);
  if (new RegExp(`^admin/media/${uuid}$`).test(path))
    return ["PATCH", "DELETE"].includes(method);
  if (path === "admin/blog/categories") return ["GET", "POST"].includes(method);
  if (new RegExp(`^admin/blog/categories/${uuid}$`).test(path))
    return ["PATCH", "DELETE"].includes(method);
  if (path === "admin/blogs") return ["GET", "POST"].includes(method);
  if (new RegExp(`^admin/blogs/${uuid}$`).test(path))
    return ["GET", "PATCH", "DELETE"].includes(method);
  if (new RegExp(`^admin/blogs/${uuid}/(publish|unpublish)$`).test(path))
    return method === "POST";
  if (
    /^(blogs(\/[a-z0-9-]+(\/related)?)?|blog\/categories(\/[a-z0-9-]+)?)$/.test(
      path,
    )
  )
    return method === "GET";
  return false;
}
export function apiFailure(status: number, message: string) {
  return Response.json(
    { error: { code: "proxy_error", message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
export async function proxy(request: Request, path: string) {
  if (!allowedEndpoint(path, request.method))
    return apiFailure(404, "Endpoint not found");
  let config: ReturnType<typeof apiEnv>;
  let companyOs: boolean;
  try {
    config = apiEnv();
    companyOs = Boolean(companyOsAdminUrl());
    if (companyOs && (path.startsWith("auth/") || path.startsWith("admin/"))) {
      return apiFailure(404, "Website administration has moved to Company OS.");
    }
  } catch {
    return apiFailure(503, "Backend API configuration is unavailable.");
  }
  if (
    request.method !== "GET" &&
    (request.headers.get("origin") !== config.origin ||
      request.headers.get("X-CSRF-Protection") !== "1")
  )
    return apiFailure(403, "Request origin and CSRF header required");
  const headers = new Headers({ Origin: config.origin });
  const cookie = sessionCookie(
    request.headers.get("cookie"),
    config.cookieName,
  );
  if (cookie && !companyOs) headers.set("Cookie", cookie);
  if (request.method !== "GET") headers.set("X-CSRF-Protection", "1");
  const type = request.headers.get("content-type");
  if (type) headers.set("Content-Type", type);
  let body: Uint8Array | undefined;
  if (request.body) {
    const limit =
      path === "admin/media" && request.method === "POST"
        ? 5308416
        : path.startsWith("auth/")
          ? 4096
          : (path === "admin/blogs" && request.method === "POST") ||
              (/^admin\/blogs\/[0-9a-f-]+$/.test(path) &&
                request.method === "PATCH")
            ? 524288
            : 65536;
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let length = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel();
        return apiFailure(413, "Request body too large");
      }
      chunks.push(value);
    }
    body = Buffer.concat(chunks);
  }
  try {
    const result = await fetch(
      `${config.base}/${path}${new URL(request.url).search}`,
      {
        method: request.method,
        headers,
        body: body as BodyInit | undefined,
        cache: "no-store",
        redirect: "manual",
        signal: AbortSignal.timeout(30000),
      },
    );
    const outgoing = new Headers({
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    const retry = result.headers.get("retry-after");
    if (retry) outgoing.set("Retry-After", retry);
    for (const cookie of result.headers.getSetCookie()) {
      if (
        !companyOs &&
        cookie.startsWith(`${config.cookieName}=`) &&
        /;\s*HttpOnly/i.test(cookie) &&
        !/;\s*Domain=/i.test(cookie)
      )
        outgoing.append("Set-Cookie", cookie);
    }
    if (result.status >= 300 && result.status < 400)
      return apiFailure(502, "Unexpected backend redirect.");
    return new Response(await result.arrayBuffer(), {
      status: result.status,
      headers: outgoing,
    });
  } catch {
    return apiFailure(502, "Backend unavailable. Please try again shortly.");
  }
}
