import {
  emptyContact,
  validateContactFields,
  type ContactValues,
} from "@/lib/contact/contact";
import { apiEnv } from "@/lib/env";
import { proxy } from "@/lib/api/proxy";
export async function POST(request: Request) {
  let origin: string;
  try {
    origin = apiEnv().origin;
  } catch {
    return Response.json(
      { message: "Backend API configuration is unavailable." },
      { status: 503 },
    );
  }
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("X-CSRF-Protection") !== "1"
  )
    return Response.json(
      { message: "Invalid request origin or CSRF header." },
      { status: 403 },
    );
  if (!request.headers.get("content-type")?.includes("application/json"))
    return Response.json({ message: "Expected JSON." }, { status: 415 });
  let payload: Record<string, unknown>;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 65536) {
        await reader.cancel();
        return Response.json(
          { message: "Enquiry is too large." },
          { status: 413 },
        );
      }
      chunks.push(value);
    }
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      throw new Error();
    payload = parsed;
  } catch {
    return Response.json(
      { message: "Please check the form and try again." },
      { status: 400 },
    );
  }
  const values = Object.fromEntries(
    Object.keys(emptyContact).map((key) => [
      key,
      typeof payload[key] === "string" ? payload[key].trim() : "",
    ]),
  ) as ContactValues;
  const errors = validateContactFields(values);
  if (Object.keys(errors).length)
    return Response.json(
      {
        message: "Please correct the highlighted fields and try again.",
        errors,
      },
      { status: 400 },
    );
  const upstream = new Request(request.url, {
    method: "POST",
    headers: {
      Origin: origin,
      "X-CSRF-Protection": "1",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      full_name: values.name,
      email: values.email,
      phone: values.phone,
      company_name: values.company,
      service_interest: values.service,
      project_description: values.message,
      estimated_budget: values.budget,
      website: typeof payload.website === "string" ? payload.website : "",
    }),
  });
  const response = await proxy(upstream, "contact");
  const result = await response.json();
  const headers = new Headers({ "Cache-Control": "no-store" });
  const retry = response.headers.get("Retry-After");
  if (retry) headers.set("Retry-After", retry);
  return Response.json(
    {
      message:
        result.data?.message ??
        result.error?.message ??
        "Unable to submit your enquiry.",
    },
    { status: response.status, headers },
  );
}
