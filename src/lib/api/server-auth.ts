import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiEnv } from "@/lib/env";
import type { Admin } from "./types";
export async function requireAdmin(): Promise<Admin> {
  const config = apiEnv();
  const cookie = (await cookies()).get(config.cookieName);
  if (!cookie) redirect("/admin/login");
  const response = await fetch(`${config.base}/auth/me`, {
    headers: {
      Cookie: `${config.cookieName}=${cookie.value}`,
      Origin: config.origin,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 401) redirect("/admin/login?expired=1");
  if (!response.ok)
    throw new Error("Unable to verify your session. Please try again.");
  return (await response.json()).data;
}
