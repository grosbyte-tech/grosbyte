# Frontend API integration

Contract inspected from the Go/Gin router, controllers, DTOs, services, repositories, SQL queries and migrations. All examples use illustrative data and UUIDs; use IDs returned by your backend. No deployment credentials are included. Shared examples below are explicitly reused by endpoints to keep this guide compact; they define complete JSON shapes, not additional API fields.

## Connection, authentication and shared rules

- Base URL: `http://localhost:8080/api/v1` with the default `PORT=8080`. Production: your deployed API origin + `/api/v1`; no production API hostname is hardcoded. `canonical_site_url` is the public website origin, not the API base URL.
- Public endpoints need no authentication. Admin endpoints require a valid JWT cookie **and an active admin account** checked in the database. Bearer tokens are not supported.
- Login sets an HttpOnly, host-only, `Path=/`, `SameSite=Lax` cookie: `grosbyte_admin` in development/test; `__Host-grosbyte_admin` with `Secure` in production. The token is never returned in JSON. Lifetime defaults to 15 minutes (`JWT_ACCESS_TTL`, configured between 1 minute and 1 hour); use `expires_at`. No refresh, registration, password-reset or password-change HTTP routes exist. Logout clears the cookie; there is no server-side JWT revocation mechanism.
- Browser requests that establish/use/clear the session must set `credentials: "include"`. HttpOnly means frontend JavaScript cannot read the token. SameSite=Lax requires same-site hosting for authenticated browser fetches (e.g. HTTPS sibling subdomains); CORS credentials do not override SameSite. Server-side frontend requests must explicitly forward the relevant cookie; server-side login must propagate `Set-Cookie` appropriately to the browser.
- **Write headers**, referenced throughout: `Origin: <FRONTEND_URL>` and `X-CSRF-Protection: 1` on every POST/PATCH/PUT/DELETE, including public contact, login, logout and bodyless actions. This is a fixed header, not a fetched CSRF token. Browser fetch supplies Origin; non-browser/server clients must supply it. Default allowed origin is exactly `http://localhost:3000`.
- CORS permits one exact `FRONTEND_URL` (scheme, hostname, port; no trailing slash/path). Any supplied different Origin is rejected even on GET. Preflight permits GET/POST/PATCH/PUT/DELETE, and only `Content-Type` and `X-CSRF-Protection` request headers; successful OPTIONS returns 204 without JSON. Credentials are allowed; preflight max-age is 600 seconds.
- JSON bodies require `Content-Type: application/json` (charset parameters accepted), one object, known fields and correct field types. Unknown fields, malformed JSON, multiple JSON values and null bodies are rejected. Body limits: 4 KiB normally (including authentication), 64 KiB for `/contact` and `/admin/*`, except blog create/PATCH (512 KiB) and multipart media upload. Limits apply to serialized bytes, independently of character limits.
- Every success has `{ "data": ... }`; every error has `{ "error": { "code": "...", "message": "..." } }`. Timestamps are RFC3339 JSON strings. Responses set `Cache-Control: no-store`.
- Unless noted, text is trimmed and length limits count Unicode characters; text must be valid UTF-8 and cannot contain control characters except newline/tab. Email is trimmed/lowercased and must parse as a plain address, at most 255 bytes. URL limits also enforce at most 2048 bytes.
- Resource `:id` path values must be canonical lowercase, hyphenated, nonzero UUIDs. SEO `:id` is instead a page key. Use canonical UUIDs for body references too; all references must exist.
- PATCH preserves omitted fields. For ordinary pointer fields, null also preserves the value; clear optional strings with `""`. Media-reference PATCH fields explicitly support null to clear. Media alt-text PATCH requires a non-null `alt_text`. Blog `content_json` must be omitted or a valid document; explicit null is rejected. Empty PATCH objects are otherwise accepted.

### Shared errors

These apply to every endpoint where relevant, in addition to endpoint-specific errors below. Error ordering follows middleware/parsing before business validation; do not depend on which error wins when multiple inputs are invalid.

| HTTP | Code | Message / condition |
| --- | --- | --- |
| 400 | `invalid_request` | `Invalid request fields`; JSON parsing can instead say `A valid JSON object is required` or `A single JSON object is required`. Login uses `A valid email and password are required`. |
| 401 | `unauthorized` | `Authentication required`: absent/invalid/expired cookie or inactive/missing account on protected routes. |
| 403 | `origin_not_allowed` | `Origin not allowed` |
| 403 | `cors_not_allowed` | `Preflight not allowed` |
| 403 | `csrf_failed` | `Request origin and CSRF header required` |
| 404 | `not_found` | `Resource not found`; unmatched route: `Endpoint not found` |
| 405 | `method_not_allowed` | `Method not allowed` |
| 409 | `conflict` | `Duplicate name or slug, or resource is still in use` |
| 413 | `body_too_large` | `Request body too large` |
| 415 | `unsupported_media_type` | `Content-Type must be application/json` (upload uses multipart wording) |
| 500 | `internal_error` | `An internal error occurred`, including storage failures |

Example error:
```json
{
  "error": {
    "code": "invalid_request",
    "message": "Invalid request fields"
  }
}
```

### Pagination and search

Paginated endpoints: enquiries, media, admin blogs, public blogs, featured and related blogs. Query `page` defaults to 1 (range 1–100000); `page_size` defaults to 20 (range 1–100). Values must parse as integers; invalid values return 400 `invalid_request`, message `page must be 1–100000 and page_size 1–100`. Offset is `(page-1)*page_size`.

A **paged response** means this exact envelope with the endpoint's item objects:
```json
{
  "data": {
    "items": [],
    "total": 0,
    "page": 1,
    "page_size": 20
  }
}
```

`total` is the total matching count, not page length; empty results use `[]`. Items/counts can reflect nearby snapshots during concurrent writes. No cursor, total-pages or sort parameters exist. Categories and page SEO lists are unpaginated arrays.

Where supported, `search` is trimmed, case-insensitive literal substring search (not SQL wildcard syntax), maximum 200 bytes and valid text; invalid search returns 400 `invalid_request`, message `Search must be valid text of at most 200 bytes`. Media has no search filter. Unknown query parameters are not strictly rejected; only documented ones affect results.

Browser request pattern (plain Fetch API):
```js
const API_BASE = "http://localhost:8080/api/v1";
const response = await fetch(`${API_BASE}/admin/settings`, {
  method: "PATCH",
  credentials: "include",
  headers: { "Content-Type": "application/json", "X-CSRF-Protection": "1" },
  body: JSON.stringify({ site_title: "Grosbyte Technologies" })
});
const payload = await response.json();
if (!response.ok) throw new Error(payload.error.message);
const settings = payload.data;
```

## Authentication

### POST `/api/v1/auth/login`

Access: **Public**. Headers: write headers + JSON Content-Type. Parameters: None.

Request: ```json
{
  "email": "admin@example.com",
  "password": "illustrative-password"
}
```

Response: **200** ```json
{
  "data": {
    "admin": {
      "id": "11111111-1111-4111-8111-111111111111",
      "email": "admin@example.com",
      "is_active": true
    },
    "expires_at": "2026-11-28T06:15:00Z"
  }
}
```

Errors: 400 invalid email or password length; 401 `invalid_credentials` / `Invalid email or password` for wrong credentials or inactive account; 429 `rate_limited` / `Too many login attempts; try again later`.

Both fields required. Password is 1–72 bytes and is not trimmed. Email rules above apply. Per-IP rate limiter allows a burst of 5, then replenishes one attempt/minute; 429 includes `Retry-After: 60`. Successful login sets the session cookie.

### GET `/api/v1/auth/me`

Access: **Admin**. Headers: admin cookie; no additional headers. Parameters: None.

Request: no body.

Response: **200** ```json
{
  "data": {
    "id": "11111111-1111-4111-8111-111111111111",
    "email": "admin@example.com",
    "is_active": true
  }
}
```

Errors: None beyond shared errors.

Returns the current active account; never returns password hashes or account timestamps.

### POST `/api/v1/auth/logout`

Access: **Public**. Headers: write headers. Parameters: None.

Request: no body.

Response: **200** ```json
{
  "data": {
    "message": "Logged out"
  }
}
```

Errors: None beyond shared errors.

Idempotent; no valid cookie required. Clears the session cookie even if expired. Write headers still required.

## Contacts & enquiries

Contact field rules (public/admin create require the fields marked Required; PATCH validates only supplied fields):

| Field | Max characters | Requirement |
| --- | --- | --- |
| `full_name` | 150 | Required, nonblank |
| `email` | 255 | Required, email rules above |
| `project_description` | 5000 | Required, nonblank |
| `phone` | 40 | Optional text |
| `company_name` | 200 | Optional text |
| `service_interest` | 150 | Optional text; no enum |
| `estimated_budget` | 100 | Optional text; not a number/enum |
| `admin_notes` | 5000 | Admin create/PATCH only |
| `website` | 200 | Public submission only; honeypot, leave empty |

**Enquiry response example**, reused by admin get/create/update and paged list items:

```json
{
  "data": {
    "id": "55555555-5555-4555-8555-555555555555",
    "full_name": "Example Visitor",
    "email": "visitor@example.com",
    "phone": "",
    "company_name": "Example Co",
    "service_interest": "Website development",
    "project_description": "We need a business website.",
    "estimated_budget": "",
    "admin_notes": "Follow up next week.",
    "created_at": "2026-11-28T06:00:00Z",
    "updated_at": "2026-11-28T06:00:00Z"
  }
}
```

### POST `/api/v1/contact`

Access: **Public**. Headers: write headers + JSON Content-Type. Parameters: None.

Request: ```json
{
  "full_name": "Example Visitor",
  "email": "visitor@example.com",
  "phone": "",
  "company_name": "Example Co",
  "service_interest": "Website development",
  "project_description": "We need a business website.",
  "estimated_budget": "",
  "website": ""
}
```

Response: **201** ```json
{
  "data": {
    "message": "Thank you. Your enquiry has been received."
  }
}
```

Errors: 400 field/honeypot validation; 429 `rate_limited` / `Too many enquiries; try again later`.

Per-IP burst of 3, then one submission/minute; 429 includes `Retry-After: 60`. A valid nonblank honeypot silently returns the same 201 without saving. Email notification failure does not fail a saved submission. Public requests cannot send `admin_notes`.

### GET `/api/v1/admin/enquiries`

Access: **Admin**. Headers: admin cookie; no additional headers. Parameters: `page`, `page_size`, `search`; example `?page=1&page_size=20&search=example`.

Request: no body.

Response: **200** Enquiry paged response (each item is the Enquiry object above).

Errors: 400 invalid pagination/search.

Searches full name, email and company name; sorts by created_at DESC, then id DESC.

### GET `/api/v1/admin/enquiries/:id`

Access: **Admin**. Headers: admin cookie; no additional headers. Parameters: `:id` = enquiry UUID.

Request: no body.

Response: **200** Enquiry response example above.

Errors: 400 invalid UUID; 404 missing enquiry.

### POST `/api/v1/admin/enquiries`

Access: **Admin**. Headers: admin cookie; write headers + JSON Content-Type. Parameters: None.

Request: ```json
{
  "full_name": "Example Visitor",
  "email": "visitor@example.com",
  "phone": "",
  "company_name": "Example Co",
  "service_interest": "Website development",
  "project_description": "We need a business website.",
  "estimated_budget": "",
  "admin_notes": "Follow up next week."
}
```

Response: **201** Enquiry response example above.

Errors: 400 invalid fields.

Admin creation saves directly and does not send the public submission notification.

### PATCH `/api/v1/admin/enquiries/:id`

Access: **Admin**. Headers: admin cookie; write headers + JSON Content-Type. Parameters: `:id` = enquiry UUID.

Request: ```json
{
  "admin_notes": "Follow up next week."
}
```

Response: **200** Enquiry response example above, with supplied changes.

Errors: 400 invalid UUID/fields; 404 missing enquiry.

### DELETE `/api/v1/admin/enquiries/:id`

Access: **Admin**. Headers: admin cookie; write headers. Parameters: `:id` = enquiry UUID.

Request: no body.

Response: **200** ```json
{
  "data": {
    "message": "Enquiry deleted"
  }
}
```

Errors: 400 invalid UUID; 404 missing enquiry (including repeat deletion).

## Media (Cloudinary)

**Media response example**, reused by upload/update and paged list items:

```json
{
  "data": {
    "id": "33333333-3333-4333-8333-333333333333",
    "public_id": "grosbyte/33333333-3333-4333-8333-333333333333",
    "secure_url": "https://res.cloudinary.com/example/image/upload/v1/grosbyte/33333333-3333-4333-8333-333333333333.png",
    "resource_type": "image",
    "mime_type": "image/png",
    "format": "png",
    "width": 800,
    "height": 600,
    "file_size": 12345,
    "alt_text": "Company logo",
    "created_at": "2026-11-28T06:00:00Z"
  }
}
```

### GET `/api/v1/admin/media`

Access: **Admin**. Headers: admin cookie; no additional headers. Parameters: `page`, `page_size`; example `?page=1&page_size=20`.

Request: no body.

Response: **200** Media paged response (each item is the Media object above).

Errors: 400 invalid pagination.

Newest first: created_at DESC, id DESC. Listing/editing existing metadata does not require Cloudinary to be configured.

### POST `/api/v1/admin/media`

Access: **Admin**. Headers: admin cookie + write headers + `Content-Type: multipart/form-data; boundary=...`. There is **no JSON upload request**. Use FormData and let the browser set Content-Type/boundary.

Request fields: exactly one `file` part with a filename, plus at most one optional text `alt_text` part. Duplicate fields, unknown fields, a missing file, or a file-valued alt_text are rejected. No remote URL, public ID or upload signature is accepted.

```js
const form = new FormData();
form.append("file", file); // File from an input
form.append("alt_text", "Company logo");
const response = await fetch(`${API_BASE}/admin/media`, {
  method: "POST", credentials: "include",
  headers: { "X-CSRF-Protection": "1" }, body: form
});
const payload = await response.json();
```

Response: **201**, Media response example above. Save `data.id` for settings/blog references; use `data.secure_url` for delivery. Signing and Cloudinary credentials remain on the backend.

Validation: actual file content must fully decode as JPEG or PNG, maximum 5 MiB (5,242,880 bytes), width/height each 1–8192 and area ≤16,000,000 pixels. Total multipart body ≤5 MiB +64 KiB (5,308,416 bytes). Filename extension/client MIME is not trusted. SVG, ICO, GIF, WebP and AVIF are unsupported. `alt_text` is trimmed, at most 500 characters; its multipart part must also be ≤2000 bytes.

Errors: 400 `invalid_request` for fields/dimensions/alt text; 413 `body_too_large`; 415 `unsupported_media_type` / `Content-Type must be multipart/form-data`; 415 `unsupported_image` / `Upload a valid JPEG or PNG image`; 503 `service_unavailable` / `Media provider is not configured`; 502 `provider_error` / `Media provider operation failed`; shared errors also apply.

An upload error can occur after remote storage succeeds; retries can create another asset. There is no idempotency key or direct-to-Cloudinary frontend endpoint.

### PATCH `/api/v1/admin/media/:id`

Access: **Admin**. Headers: admin cookie; write headers + JSON Content-Type. Parameters: `:id` = media UUID.

Request: ```json
{
  "alt_text": "Company logo"
}
```

Response: **200** Media response example above.

Errors: 400 invalid UUID, missing/null alt_text or invalid text; 404 missing media.

Only alt_text can be edited, trimmed to at most 500 characters; empty string clears it. There is no file-replacement or single-media GET route.

### DELETE `/api/v1/admin/media/:id`

Access: **Admin**. Headers: admin cookie; write headers. Parameters: `:id` = media UUID.

Request: no body.

Response: **200** ```json
{
  "data": {
    "message": "Media deleted"
  }
}
```

Errors: 400 invalid UUID; 404 missing media; 409 `media_in_use` / `Replace or remove media references before deletion`; 503 `service_unavailable`; 502 `provider_error`.

References from settings, page SEO, blog cover/OG images, or rich-text embedded images in any draft/published blog block deletion. Clear/reassign them first. Deletes Cloudinary asset and metadata; remote/database operations are not atomic. If remote deletion succeeds but database completion fails, retry deletion to reconcile. CDN invalidation is requested.

## Website settings & SEO

**Admin Settings response example** (all fields are flat):

```json
{
  "data": {
    "website_name": "Grosbyte",
    "company_name": "Grosbyte Technologies",
    "site_description": "Software for businesses.",
    "contact_email": "hello@example.com",
    "contact_phone": "",
    "whatsapp_number": "",
    "business_address": "Kathmandu",
    "facebook_url": "",
    "instagram_url": "",
    "linkedin_url": "",
    "youtube_url": "",
    "github_url": "",
    "site_title": "Grosbyte Technologies",
    "title_template": "%s | Grosbyte",
    "meta_description": "Software for businesses.",
    "canonical_site_url": "https://grosbyte.com",
    "default_og_title": "",
    "default_og_description": "",
    "twitter_card": "summary_large_image",
    "default_locale": "en_US",
    "robots_index": true,
    "robots_follow": true,
    "default_og_image_id": null,
    "favicon_id": null,
    "logo_id": null,
    "updated_at": "2026-11-28T06:00:00Z"
  }
}
```

### GET `/api/v1/settings/public`

Access: **Public**. Headers: no additional headers. Parameters: None.

Request: no body.

Response: **200** ```json
{
  "data": {
    "website_name": "Grosbyte",
    "company_name": "Grosbyte Technologies",
    "site_description": "Software for businesses.",
    "contact_email": "hello@example.com",
    "contact_phone": "",
    "whatsapp_number": "",
    "business_address": "Kathmandu",
    "facebook_url": "",
    "instagram_url": "",
    "linkedin_url": "",
    "youtube_url": "",
    "github_url": "",
    "site_title": "Grosbyte Technologies",
    "title_template": "%s | Grosbyte",
    "meta_description": "Software for businesses.",
    "canonical_site_url": "https://grosbyte.com",
    "default_og_title": "",
    "default_og_description": "",
    "twitter_card": "summary_large_image",
    "default_locale": "en_US",
    "robots_index": true,
    "robots_follow": true,
    "default_og_image_url": "https://grosbyte.com/icons/logo-removebg.png",
    "favicon_url": "https://grosbyte.com/icons/logo-removebg.png",
    "logo_url": "https://grosbyte.com/logo.png"
  }
}
```

Errors: 404 if required settings/media lookup is missing.

Includes general/global SEO and resolved delivery URLs, omitting media IDs and updated_at. When image references are null, the three URLs shown above are the hardcoded fallbacks.

### GET `/api/v1/admin/settings`

Access: **Admin**. Headers: admin cookie; no additional headers. Parameters: None.

Request: no body.

Response: **200** Admin Settings response example above.

Errors: 404 if singleton settings row is missing.

### PATCH `/api/v1/admin/settings`

Access: **Admin**. Headers: admin cookie; write headers + JSON Content-Type. Parameters: None.

Request: ```json
{
  "site_title": "Grosbyte Technologies",
  "title_template": "%s | Grosbyte",
  "robots_index": true,
  "favicon_id": null
}
```

Response: **200** Admin Settings response example above, with supplied changes.

Errors: 400 `invalid_request` for validation; 400 `invalid_media_reference` / `Referenced media does not exist`; 404 if singleton row missing.

All fields in the Admin Settings example except `updated_at` are accepted PATCH fields. Rules:

| Fields | Maximum / validation |
| --- | --- |
| `website_name` | 150, nonblank if supplied |
| `company_name` | 200, nonblank if supplied |
| `site_description`, `business_address`, `meta_description`, `default_og_description` | 500, may be empty |
| `contact_email` | 255, empty or valid email |
| `contact_phone`, `whatsapp_number` | 40, optional text |
| `site_title` | 200, nonblank if supplied |
| `title_template` | 200, empty or contains exactly one `%s` |
| `default_og_title` | 200, may be empty |
| `canonical_site_url` | 2048, HTTPS origin, no credentials/path/query/fragment; one trailing slash is removed |
| `facebook_url`, `instagram_url`, `linkedin_url`, `youtube_url`, `github_url` | 2048, empty or HTTPS with exact corresponding host (`facebook.com`, etc.) or its `www.` variant; no alternate hosts or ports |
| `twitter_card` | `summary` or `summary_large_image` |
| `default_locale` | Maximum 20; regex `^[a-z]{2,3}_[A-Z]{2}$`, e.g. `en_US` |
| `robots_index`, `robots_follow` | Boolean; false is preserved |
| `default_og_image_id`, `favicon_id`, `logo_id` | Existing media UUID or null (clear); omission preserves |

### Page keys

The `:pageKey` and admin `:id` parameters below are the same closed registry, **not UUIDs**. Unknown keys return 404.

| Key | Website path |
| --- | --- |
| `home` | `/` |
| `about` | `/about` |
| `services` | `/services` |
| `contact` | `/contact` |
| `service-custom-software-development` | `/services/custom-software-development` |
| `service-website-ecommerce-development` | `/services/website-ecommerce-development` |
| `service-web-mobile-applications` | `/services/web-mobile-applications` |
| `service-crm-erp-solutions` | `/services/crm-erp-solutions` |
| `service-business-automation` | `/services/business-automation` |
| `service-ai-automation-integrations` | `/services/ai-automation-integrations` |
| `service-digital-marketing` | `/services/digital-marketing` |
| `service-seo` | `/services/seo` |
| `service-social-media-marketing` | `/services/social-media-marketing` |
| `service-branding-design` | `/services/branding-design` |

Page override request fields: `title`/`og_title` ≤200 characters; `meta_description`/`og_description` ≤500; `canonical_url` ≤2048; all trimmed and optional. `og_image_id` is an existing nonzero media UUID or null. `robots_index`/`robots_follow` accept true, false or null. Empty text and null media/booleans inherit globals.

A nonempty canonical URL must be HTTPS, match the configured canonical origin exactly, and use one of the registered paths (it need not match the key being updated); no credentials/query/fragment/encoded path aliases. The home origin without `/` is also accepted. Old-origin overrides are ignored after the global canonical origin changes.

### GET `/api/v1/seo/pages/:pageKey`

Access: **Public**. Headers: no additional headers. Parameters: `:pageKey` from registry; example `/seo/pages/about`.

Request: no body.

Response: **200** ```json
{
  "data": {
    "page_key": "about",
    "path": "/about",
    "title": "About Us | Grosbyte",
    "meta_description": "Meet our team.",
    "canonical_url": "https://grosbyte.com/about",
    "og_title": "Grosbyte Technologies",
    "og_description": "Software for businesses.",
    "og_image_url": "https://grosbyte.com/icons/logo-removebg.png",
    "robots_index": true,
    "robots_follow": true,
    "twitter_card": "summary_large_image",
    "locale": "en_US"
  }
}
```

Errors: 404 unknown key or missing required settings/media.

Resolves overrides and global defaults. An explicit page title is formatted with title_template once; absent page title uses site_title directly. OG title/description inherit global OG text, falling back to global site_title/meta_description (not the page title/description). Image/robots inherit globals unless overridden. Do not apply the title template again.

### GET `/api/v1/admin/seo/pages`

Access: **Admin**. Headers: admin cookie; no additional headers. Parameters: None.

Request: no body.

Response: **200** An array of all 14 registered Page SEO objects. Example stored item:

```json
{
  "data": [
    {
      "page_key": "about",
      "path": "/about",
      "title": "About Us",
      "meta_description": "Meet our team.",
      "canonical_url": "",
      "og_title": "",
      "og_description": "",
      "og_image_id": null,
      "robots_index": null,
      "robots_follow": true,
      "updated_at": "2026-11-28T06:00:00Z"
    }
  ]
}
```

Errors: None beyond shared errors.

The example shows one array item; the actual list always includes all 14 keys in registry order. Unconfigured entries have empty text, null image/robots fields and omit updated_at. Stored entries include updated_at. No pagination.

### PUT `/api/v1/admin/seo/pages/:id`

Access: **Admin**. Headers: admin cookie; write headers + JSON Content-Type. Parameters: `:id` = page key, e.g. `about`.

Request: ```json
{
  "title": "About Us",
  "meta_description": "Meet our team.",
  "canonical_url": "",
  "og_title": "",
  "og_description": "",
  "og_image_id": null,
  "robots_index": null,
  "robots_follow": true
}
```

Response: **200** ```json
{
  "data": {
    "page_key": "about",
    "path": "/about",
    "title": "About Us",
    "meta_description": "Meet our team.",
    "canonical_url": "",
    "og_title": "",
    "og_description": "",
    "og_image_id": null,
    "robots_index": null,
    "robots_follow": true,
    "updated_at": "2026-11-28T06:00:00Z"
  }
}
```

Errors: 400 invalid fields/canonical; 400 `invalid_media_reference`; 404 unknown key or missing settings.

Full replacement/upsert, always 200: omitted text becomes empty, omitted image/robots becomes null, restoring inheritance for those fields.

### DELETE `/api/v1/admin/seo/pages/:id`

Access: **Admin**. Headers: admin cookie; write headers. Parameters: `:id` = page key.

Request: no body.

Response: **200** ```json
{
  "data": {
    "message": "Page SEO inherits global defaults"
  }
}
```

Errors: 404 unknown key.

Removes stored override; repeated deletion of a registered key succeeds. The key remains in the registry/list and effective SEO inherits global settings.

## Blogs & categories

Category rules: `name` and `slug` required on create, each ≤150 characters; optional `description` ≤1000. Slug must match `^[a-z0-9]+(-[a-z0-9]+)*$`. Names are unique case-insensitively; slugs are unique. PATCH accepts any subset of these fields; required values cannot be set blank.

**Category response example**, reused below:

```json
{
  "data": {
    "id": "22222222-2222-4222-8222-222222222222",
    "name": "Web Development",
    "slug": "web-development",
    "description": "Practical website articles",
    "created_at": "2026-11-28T06:00:00Z",
    "updated_at": "2026-11-28T06:00:00Z"
  }
}
```

### GET `/api/v1/blog/categories`

Access: **Public**. Headers: no additional headers. Parameters: None.

Request: no body.

Response: **200** ```json
{
  "data": [
    {
      "id": "22222222-2222-4222-8222-222222222222",
      "name": "Web Development",
      "slug": "web-development",
      "description": "Practical website articles",
      "created_at": "2026-11-28T06:00:00Z",
      "updated_at": "2026-11-28T06:00:00Z"
    }
  ]
}
```

Errors: None beyond shared errors.

No parameters/body or pagination; returns all categories ordered by name, id (including categories with no published posts). Empty list is data: [].

### GET `/api/v1/admin/blog/categories`

Access: **Admin**. Headers: admin cookie; no additional headers. Parameters: None.

Request: no body.

Response: **200** ```json
{
  "data": [
    {
      "id": "22222222-2222-4222-8222-222222222222",
      "name": "Web Development",
      "slug": "web-development",
      "description": "Practical website articles",
      "created_at": "2026-11-28T06:00:00Z",
      "updated_at": "2026-11-28T06:00:00Z"
    }
  ]
}
```

Errors: None beyond shared errors.

No parameters/body or pagination; returns all categories ordered by name, id (including categories with no published posts). Empty list is data: [].

### GET `/api/v1/blog/categories/:slug`

Access: **Public**. Headers: no additional headers. Parameters: `:slug` = category slug, e.g. `web-development`.

Request: no body.

Response: **200** Category response example above.

Errors: 400 invalid slug; 404 missing category.

### POST `/api/v1/admin/blog/categories`

Access: **Admin**. Headers: admin cookie; write headers + JSON Content-Type. Parameters: None.

Request: ```json
{
  "name": "Web Development",
  "slug": "web-development",
  "description": "Practical website articles"
}
```

Response: **201** Category response example above.

Errors: 400 invalid fields; 409 duplicate name/slug.

### PATCH `/api/v1/admin/blog/categories/:id`

Access: **Admin**. Headers: admin cookie; write headers + JSON Content-Type. Parameters: `:id` = category UUID.

Request: ```json
{
  "description": "Practical website articles"
}
```

Response: **200** Category response example above, with supplied changes.

Errors: 400 invalid UUID/fields; 404 missing category; 409 duplicate name/slug.

### DELETE `/api/v1/admin/blog/categories/:id`

Access: **Admin**. Headers: admin cookie; write headers. Parameters: `:id` = category UUID.

Request: no body.

Response: **200** ```json
{
  "data": {
    "message": "Deleted"
  }
}
```

Errors: 400 invalid UUID; 404 missing category; 409 if any draft/published post still uses category.

Reassign or delete referencing posts before deleting a category. No admin single-category GET by UUID exists.

### Blog fields and lifecycle

| Field | Create / validation |
| --- | --- |
| `title` | Required, nonblank, ≤200 characters |
| `slug` | Required, ≤200, same slug regex as categories; `featured` is reserved |
| `excerpt` | Required, nonblank, ≤1000 |
| `content_format` | `markdown` (default on create) or `tiptap_json_v1` |
| `content` | Required only for Markdown, nonblank, ≤50000 characters; whitespace preserved |
| `content_json` | Required for rich-text create; Tiptap document object, not a string; schema below |
| `category_id` | Required, existing nonzero category UUID |
| `cover_image_id`, `og_image_id` | Optional existing nonzero media UUID or null |
| `is_featured` | Optional boolean, defaults false |
| `seo_title`, `seo_description` | Optional, ≤200 / ≤500, empty means inherit |

These are the only create/PATCH fields. `status`, `author_id`, IDs and timestamps are server-controlled and rejected as unknown input fields. Author comes from the admin session. New posts are always drafts. Required fields apply even to drafts. Blog create/PATCH bodies must fit 512 KiB; category endpoints retain 64 KiB. Rich-text content rules below take precedence over ordinary PATCH null rules. PATCH follows shared omission/null rules; media null clears references, category null preserves its current value.

Publish sets the first published_at; unpublish returns to draft while preserving it; republish keeps the original time. Repeated publish/unpublish succeeds for an existing post. Updating a published post changes its public content immediately. Public endpoints only return published posts.

**Admin Post mutation response example** (create/PATCH/publish/unpublish):

```json
{
  "data": {
    "id": "44444444-4444-4444-8444-444444444444",
    "title": "Building a useful website",
    "slug": "building-a-useful-website",
    "excerpt": "Start with customer questions.",
    "content": "# A useful website\n\nHelp visitors find the next step.",
    "category_id": "22222222-2222-4222-8222-222222222222",
    "cover_image_id": null,
    "is_featured": false,
    "seo_title": "Website guide",
    "seo_description": "Plan a useful website.",
    "og_image_id": null,
    "author_id": "11111111-1111-4111-8111-111111111111",
    "status": "draft",
    "published_at": null,
    "created_at": "2026-11-28T06:00:00Z",
    "updated_at": "2026-11-28T06:00:00Z",
    "content_format": "markdown"
  }
}
```

Admin GET/list return the same fields, including the active content representation, plus `category_name` and `category_slug`. They also include `cover_image_url`, `cover_image_alt`, `og_image_url` when nonempty. These joined fields are omitted from mutation responses. Example admin detail:

```json
{
  "data": {
    "id": "44444444-4444-4444-8444-444444444444",
    "title": "Building a useful website",
    "slug": "building-a-useful-website",
    "excerpt": "Start with customer questions.",
    "content": "# A useful website\n\nHelp visitors find the next step.",
    "category_id": "22222222-2222-4222-8222-222222222222",
    "cover_image_id": null,
    "is_featured": false,
    "seo_title": "Website guide",
    "seo_description": "Plan a useful website.",
    "og_image_id": null,
    "author_id": "11111111-1111-4111-8111-111111111111",
    "status": "draft",
    "published_at": null,
    "created_at": "2026-11-28T06:00:00Z",
    "updated_at": "2026-11-28T06:00:00Z",
    "category_name": "Web Development",
    "category_slug": "web-development",
    "content_format": "markdown"
  }
}
```

**Public Blog paged response example** (list/featured/related):

```json
{
  "data": {
    "items": [
      {
        "title": "Building a useful website",
        "slug": "building-a-useful-website",
        "excerpt": "Start with customer questions.",
        "category_name": "Web Development",
        "category_slug": "web-development",
        "cover_image_url": "",
        "cover_image_alt": "",
        "published_at": "2026-11-28T06:00:00Z",
        "updated_at": "2026-11-28T06:00:00Z",
        "content_format": "markdown"
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 20
  }
}
```

### Versioned rich-text content contract

Apply Goose migration `00006_blog_rich_text.sql` before deploying this API. Existing rows default to `markdown`, with their content unchanged and content_json SQL NULL. No automatic Markdown conversion occurs. The migration's rollback refuses to run while any rich-text articles remain, avoiding silent loss.

Existing endpoints, success statuses, categories, publishing dates, SEO and cookie/CSRF authentication are unchanged. Examples below show the exact new request fields; UUIDs must reference existing records.

**Create Markdown** — `POST /api/v1/admin/blogs` (the format may be omitted for old clients):

```json
{
  "title": "Markdown article",
  "slug": "markdown-article",
  "excerpt": "A short summary.",
  "category_id": "22222222-2222-4222-8222-222222222222",
  "content_format": "markdown",
  "content": "# Heading\n\nOriginal Markdown remains unchanged."
}
```

**Create rich text** — same endpoint, with a JSON object instead of Markdown:

```json
{
  "title": "Rich article",
  "slug": "rich-article",
  "excerpt": "A short summary.",
  "category_id": "22222222-2222-4222-8222-222222222222",
  "content_format": "tiptap_json_v1",
  "content_json": {
    "type": "doc",
    "content": [
      {"type": "heading", "attrs": {"level": 2, "textAlign": "left"}, "content": [{"type": "text", "text": "Introduction"}]},
      {"type": "paragraph", "content": [{"type": "text", "text": "Formatted text", "marks": [{"type": "bold"}, {"type": "underline"}, {"type": "textStyle", "attrs": {"color": "#336699"}}, {"type": "highlight", "attrs": {"color": "#ffff00"}}]}]},
      {"type": "image", "attrs": {"mediaId": "33333333-3333-4333-8333-333333333333", "alt": "Project diagram"}},
      {"type": "paragraph", "content": [{"type": "text", "text": "Text after the image."}]}
    ]
  }
}
```

Do not send nonempty content with a rich-text create, or content_json with a Markdown create. Missing/empty/null content_format on create defaults to markdown; all other unrecognized format values fail. On PATCH, omitted/null content_format preserves the existing format; empty or unknown strings fail. `content_json: null` is invalid for either format; omit the field when not editing it. Rich content is a JSON object, never JSON serialized inside a string.

**PATCH semantics** — `PATCH /api/v1/admin/blogs/:id`:

| Intent | Send |
| --- | --- |
| Edit legacy Markdown | `{"content":"Updated Markdown"}` |
| Edit existing rich text | `{"content_json":{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Updated text"}]}]}}` |
| Change title/SEO/etc. | Only changed fields; both content representations are preserved |
| Explicit Markdown → rich text | `content_format: "tiptap_json_v1"` and a complete valid content_json; omit content |
| Explicit rich text → Markdown | `content_format: "markdown"` and complete nonblank content; omit content_json |

A format switch requires the new representation in the same request. Sending content_json to a Markdown post without switching format fails. Sending a non-null content field to a rich-text post without explicitly switching to Markdown fails, preventing old editors from overwriting rich content. Ordinary content:null remains an omitted PATCH field. Every content_json update replaces the whole document; JSON-tree patches are not supported.

On Markdown → rich conversion, the database retains the original Markdown verbatim. On an explicit switch back to Markdown, the supplied content becomes authoritative and content_json is cleared; clients should export rich content first if they need to retain both versions. There is no revision-history endpoint.

**Response shapes**:

- Admin create/PATCH/publish/unpublish/detail/list: always content_format. Markdown posts include content and omit content_json. Rich posts include content_json and omit content. If a rich post was converted from Markdown, admins additionally receive read-only original_markdown containing that preserved source; otherwise it is omitted. Do not send original_markdown back in writes.
- Public detail: content_format plus only the active representation; never original_markdown. The existing SEO object and other public fields are unchanged. Embedded image nodes include mediaId and canonical src; these asset UUIDs are identifiers, not credentials.
- Public list/featured/related: content_format but neither content nor content_json. Admin lists still include complete active content.
- Rich JSON uses native objects/arrays, not quoted JSON strings. Object key order, insignificant whitespace and empty optional arrays/maps may normalize. Text, marks, supported attributes and node order are retained. Image src is resolved from the database.

Example **201 rich-text create response** without images (joined category/image fields remain omitted from mutations):

```json
{
  "data": {
    "id": "44444444-4444-4444-8444-444444444444",
    "title": "Rich article",
    "slug": "rich-article",
    "excerpt": "A short summary.",
    "content_format": "tiptap_json_v1",
    "content_json": {"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Hello rich text"}]}]},
    "category_id": "22222222-2222-4222-8222-222222222222",
    "cover_image_id": null,
    "is_featured": false,
    "seo_title": "",
    "seo_description": "",
    "og_image_id": null,
    "author_id": "11111111-1111-4111-8111-111111111111",
    "status": "draft",
    "published_at": null,
    "created_at": "2026-11-30T06:00:00Z",
    "updated_at": "2026-11-30T06:00:00Z"
  }
}
```

#### Allowed Tiptap schema (v1)

The root is one `doc` with a nonempty block content array. Node keys are only type, attrs, content, marks and text. Unknown keys, nodes, marks, attributes, duplicate object keys and invalid nesting are rejected with 400 invalid_request. Text must be valid Unicode and satisfy the shared control-character rules. Empty paragraphs are allowed inside a meaningful document. At least one non-whitespace text node or valid image is required, even for drafts; rules/blank paragraphs alone do not qualify.

| Node | Allowed attrs and children |
| --- | --- |
| `doc` | No attrs; block children |
| `paragraph` | Optional textAlign; text/hardBreak children |
| `heading` | Required integer level 1–6; optional textAlign; text/hardBreak children |
| `text` | Required nonempty text string; optional marks; no attrs/children |
| `hardBreak`, `horizontalRule` | No attrs/children; hardBreak is inline, horizontalRule is a block |
| `blockquote` | No attrs; one or more blocks |
| `bulletList` | No attrs; one or more listItem nodes |
| `orderedList` | Optional start integer 1–1000000 (null accepted as default), optional type null/1/a/A/i/I (non-null values are strings); one or more listItem nodes |
| `listItem` | No attrs; first child paragraph, then blocks |
| `table` | No attrs; 1–100 tableRow children |
| `tableRow` | No attrs; 1–20 tableCell/tableHeader children |
| `tableCell`, `tableHeader` | Optional colspan/rowspan integers 1–20 (default 1); colwidth null or one integer 0–4096 per spanned column; one or more blocks; direct nested tables rejected |
| `image` | Required mediaId, optional src, alt, title, width, height; block node with no children/marks |

Text alignment accepts left, center, right, justify or null, only on paragraphs/headings. Table spans must form a rectangular grid of at most 20 columns, without overlaps or out-of-range row spans.

Marks are allowed on text/hardBreak, with no duplicate mark types:

| Mark | Allowed attrs |
| --- | --- |
| `bold`, `italic`, `underline`, `strike` | None |
| `textStyle` | color |
| `highlight` | color |
| `link` | href, target, rel, class |

Colors accept null or hexadecimal `#RGB`, `#RRGGBB`, `#RRGGBBAA` only. Normalize pasted/browser rgb() or named colors to hex before submission. Arbitrary CSS, styles, classes and event attributes are not accepted.

Links require href of at most 2048 bytes: absolute HTTP(S) without credentials, a root-relative path (not `//`), a fragment, or a plain `mailto:` email without query/fragment. Javascript/data/file URLs, backslashes and raw/percent-encoded control characters are rejected. target is omitted/null/_self/_blank. rel is omitted/null or a whitespace-separated subset of noopener/noreferrer/nofollow, at most 100 characters. class may only be omitted/null. Frontend rendering must enforce noopener/noreferrer for external blank-target links.

Images use a canonical nonzero media UUID in attrs.mediaId. Upload/select through the existing admin Media API; there is no new upload route. src can be omitted/null or a valid HTTPS URL, but the backend always replaces it with the selected asset's stored secure_url before saving. Missing assets return 400 invalid_media_reference. alt/title are optional/null, at most 500 characters; width/height are optional/null integers 1–8192. External URL-only images, data/blob URLs, arbitrary embeds and untracked images are rejected. Backend processing never fetches client-provided URLs.

#### Limits, publishing and media integrity

- POST /admin/blogs and PATCH /admin/blogs/:id: 512 KiB total serialized request (524288 bytes); oversize requests return 413 body_too_large. Other admin JSON routes retain 64 KiB.
- Rich documents: at most 256 KiB compact JSON (262144 bytes), including resolved image URLs; raw document input at most 512 KiB. JSONB formatting whitespace does not consume the compact limit.
- At most 5000 nodes, depth 32 (root counts as depth 1), 100000 Unicode text characters total, 100 image occurrences. Excess or malformed content returns 400 invalid_request.
- Markdown retains its original 50000-character limit and exact whitespace.
- Active content is validated again under a post row lock when publishing. Drafts and already-published edits must also be valid. Unpublish remains available even if stored content needs repair.
- Extracted unique embedded media IDs are written to blog_content_media in the same transaction as the document. Media rows are locked in UUID order before attaching references; foreign keys use ON DELETE RESTRICT. Both draft and published references block remote deletion with 409 media_in_use. Replacing content removes obsolete references; deleting a post cascades its references but does not delete assets.
- Media deletion also checks stored Markdown for the asset's exact secure_url, including reference-style links and original Markdown retained after conversion. This conservative check protects legacy drafts and published articles without a backfill; a URL mentioned as plain text also blocks deletion. Markdown create/save/publish locks matching media rows in UUID order and records their IDs in blog_content_media without rewriting the Markdown. Existing Tiptap and cover/OG/settings/page reference protection remains unchanged. Arbitrary transformed/external URL aliases are not resolved to media IDs.

#### Frontend integration requirements

1. Keep rendering/editing Markdown when content_format is markdown. Do not auto-convert on load or use a Markdown fallback when reading a rich-text post.
2. Use editor.getJSON() for rich articles and load content_json into Tiptap. Configure only the schema above: disable unsupported StarterKit features such as code/codeBlock. Add the matching underline, color/textStyle, multicolor highlight, link, textAlign, table and image extensions as needed. This follows Tiptap's [JSON persistence model](https://tiptap.dev/docs/guides/output-json-html).
3. Extend the image node schema to retain mediaId; otherwise Tiptap can drop it on load/save. Use block images (inline:false) between paragraphs. Supply the existing media secure_url for editor preview; save mediaId and use the backend's canonical response afterward.
4. Update frontend API types, editor validation and the Next.js proxy's existing 64 KiB blog-write limit to the 512 KiB backend limit. Do not raise unrelated route limits. No frontend files were changed by this backend upgrade.
5. Render rich content with an allowlisted JSON-to-React/HTML renderer matching the same extensions; derive the table of contents from heading nodes. Escape text, validate link/image protocols and sanitize HTML if inserting generated HTML. JSON and admin authentication alone do not make arbitrary HTML safe. Strings containing HTML inside text nodes are literal text, not executable nodes.
6. Preserve existing SEO handling and apply final SEO titles only once. A body H1 is now retained as level 1; frontend heading semantics/styles must be decided explicitly, not silently converted by the API.

### GET `/api/v1/blogs`

Access: **Public**. Headers: no additional headers. Parameters: `page`, `page_size`, `search`, `category` (category slug, not UUID); example `?page=1&page_size=20&category=web-development&search=website`.

Request: no body.

Response: **200** Public Blog paged response example above.

Errors: 400 invalid pagination/search/category slug.

Sorts by published_at DESC, id DESC; search checks title + excerpt. Valid nonexistent category returns an empty list. Public status query is ignored. List items include content_format, but omit content, content_json, SEO, IDs, status, is_featured and editorial fields.

### GET `/api/v1/blogs/featured`

Access: **Public**. Headers: no additional headers. Parameters: `page`, `page_size`, `search`, `category` (category slug, not UUID); example `?page=1&page_size=20&category=web-development&search=website`.

Request: no body.

Response: **200** Public Blog paged response example above.

Errors: 400 invalid pagination/search/category slug.

Same public filters/order/shape, restricted to is_featured=true. There is no featured query filter on general lists.

### GET `/api/v1/blogs/:slug`

Access: **Public**. Headers: no additional headers. Parameters: `:slug` = blog slug.

Request: no body.

Response: **200** ```json
{
  "data": {
    "title": "Building a useful website",
    "slug": "building-a-useful-website",
    "excerpt": "Start with customer questions.",
    "category_name": "Web Development",
    "category_slug": "web-development",
    "cover_image_url": "",
    "cover_image_alt": "",
    "published_at": "2026-11-28T06:00:00Z",
    "updated_at": "2026-11-28T06:00:00Z",
    "content": "# A useful website\n\nHelp visitors find the next step.",
    "seo": {
      "page_key": "",
      "path": "/blogs/building-a-useful-website",
      "title": "Website guide | Grosbyte",
      "meta_description": "Plan a useful website.",
      "canonical_url": "https://grosbyte.com/blogs/building-a-useful-website",
      "og_title": "Website guide",
      "og_description": "Plan a useful website.",
      "og_image_url": "https://grosbyte.com/icons/logo-removebg.png",
      "robots_index": true,
      "robots_follow": true,
      "twitter_card": "summary_large_image",
      "locale": "en_US"
    },
    "content_format": "markdown"
  }
}
```

Errors: 400 invalid slug; 404 missing/unpublished post (or missing SEO dependency).

Detail adds content_format and either Markdown content or Tiptap content_json, plus effective seo; seo.page_key is the empty string. SEO title/description inherit global site_title/meta_description when post SEO text is empty (not article title/excerpt). A post SEO title uses the global title template once. OG text uses post SEO text, then global OG values, then effective title/description. OG image precedence: post OG → cover → global default. Canonical is canonical_site_url + /blogs/{slug}. Render Markdown with raw HTML disabled or sanitized and safe URL protocols.

### GET `/api/v1/blogs/:slug/related`

Access: **Public**. Headers: no additional headers. Parameters: `:slug` = published source blog; `page`, `page_size`, `search`. Supplied `category` is overwritten with the source category.

Request: no body.

Response: **200** Public Blog paged response example above (with other posts as items).

Errors: 400 invalid slug/pagination/search; 404 missing/unpublished source.

Returns other published posts in the source category, excludes source slug, uses public list order/search. Zero matches returns an empty page.

### GET `/api/v1/admin/blogs`

Access: **Admin**. Headers: admin cookie; no additional headers. Parameters: `page`, `page_size`, `search`, `category` (category slug, not UUID); example `?page=1&page_size=20&category=web-development&search=website`. Also `status=draft` or `status=published`; omitted/empty includes both.

Request: no body.

Response: **200** Admin Post paged response: each item uses the admin detail example above.

Errors: 400 invalid pagination/search/category/status.

Search checks title only. Sorts by created_at DESC, id DESC regardless of status. No is_featured filter is implemented.

### GET `/api/v1/admin/blogs/:id`

Access: **Admin**. Headers: admin cookie; no additional headers. Parameters: `:id` = blog UUID.

Request: no body.

Response: **200** Admin detail response example above.

Errors: 400 invalid UUID; 404 missing post.

### POST `/api/v1/admin/blogs`

Access: **Admin**. Headers: admin cookie; write headers + JSON Content-Type. Parameters: None.

Request: ```json
{
  "title": "Building a useful website",
  "slug": "building-a-useful-website",
  "excerpt": "Start with customer questions.",
  "content": "# A useful website\n\nHelp visitors find the next step.",
  "category_id": "22222222-2222-4222-8222-222222222222",
  "cover_image_id": null,
  "is_featured": false,
  "seo_title": "Website guide",
  "seo_description": "Plan a useful website.",
  "og_image_id": null,
  "content_format": "markdown"
}
```

Response: **201** Admin Post mutation response example above.

Errors: 400 invalid fields or nonexistent category; 400 `invalid_media_reference` for missing cover/OG media; 409 duplicate slug.

### PATCH `/api/v1/admin/blogs/:id`

Access: **Admin**. Headers: admin cookie; write headers + JSON Content-Type. Parameters: `:id` = blog UUID.

Request: ```json
{
  "seo_title": "Website guide",
  "cover_image_id": null
}
```

Response: **200** Admin Post mutation response example above, with supplied changes.

Errors: 400 invalid UUID/fields/category; 400 `invalid_media_reference`; 404 missing post; 409 duplicate slug.

### POST `/api/v1/admin/blogs/:id/publish`

Access: **Admin**. Headers: admin cookie; write headers. Parameters: `:id` = blog UUID.

Request: no body.

Response: **200** ```json
{
  "data": {
    "id": "44444444-4444-4444-8444-444444444444",
    "title": "Building a useful website",
    "slug": "building-a-useful-website",
    "excerpt": "Start with customer questions.",
    "content": "# A useful website\n\nHelp visitors find the next step.",
    "category_id": "22222222-2222-4222-8222-222222222222",
    "cover_image_id": null,
    "is_featured": false,
    "seo_title": "Website guide",
    "seo_description": "Plan a useful website.",
    "og_image_id": null,
    "author_id": "11111111-1111-4111-8111-111111111111",
    "status": "published",
    "published_at": "2026-11-28T06:00:00Z",
    "created_at": "2026-11-28T06:00:00Z",
    "updated_at": "2026-11-28T06:00:00Z",
    "content_format": "markdown"
  }
}
```

Errors: 400 invalid UUID or database field constraint; 404 missing post.

No body is read. Returns the mutation shape; updated_at changes. An unpublished post that has never been published retains published_at=null.

### POST `/api/v1/admin/blogs/:id/unpublish`

Access: **Admin**. Headers: admin cookie; write headers. Parameters: `:id` = blog UUID.

Request: no body.

Response: **200** ```json
{
  "data": {
    "id": "44444444-4444-4444-8444-444444444444",
    "title": "Building a useful website",
    "slug": "building-a-useful-website",
    "excerpt": "Start with customer questions.",
    "content": "# A useful website\n\nHelp visitors find the next step.",
    "category_id": "22222222-2222-4222-8222-222222222222",
    "cover_image_id": null,
    "is_featured": false,
    "seo_title": "Website guide",
    "seo_description": "Plan a useful website.",
    "og_image_id": null,
    "author_id": "11111111-1111-4111-8111-111111111111",
    "status": "draft",
    "published_at": "2026-11-28T06:00:00Z",
    "created_at": "2026-11-28T06:00:00Z",
    "updated_at": "2026-11-28T06:00:00Z",
    "content_format": "markdown"
  }
}
```

Errors: 400 invalid UUID or database field constraint; 404 missing post.

No body is read. Returns the mutation shape; updated_at changes. An unpublished post that has never been published retains published_at=null.

### DELETE `/api/v1/admin/blogs/:id`

Access: **Admin**. Headers: admin cookie; write headers. Parameters: `:id` = blog UUID.

Request: no body.

Response: **200** ```json
{
  "data": {
    "message": "Deleted"
  }
}
```

Errors: 400 invalid UUID; 404 missing post.

Deletes the post; does not delete its uploaded media.

## Health endpoints

### GET `/api/v1/health`

Access: **Public**. Headers: no additional headers. Parameters: None.

Request: no body.

Response: **200** ```json
{
  "data": {
    "status": "ok"
  }
}
```

Errors: None beyond shared errors.

### GET `/api/v1/ready`

Access: **Public**. Headers: no additional headers. Parameters: None.

Request: no body.

Response: **200** ```json
{
  "data": {
    "status": "ready"
  }
}
```

Errors: 503 `not_ready` / `Service unavailable` if the database ping fails (2-second deadline).

## Source traceability

The contract above was checked against `internal/server/router.go`; `internal/modules/{auth,contacts,media,settings,blogs}/{routes,controller,dto,models,service,repository}.go`; `internal/middleware/{auth,cors,security,rate_limit}.go`; `internal/request/request.go`; `internal/validation/validation.go`; `internal/response/*`; `internal/database/errors.go`; `internal/database/queries/*`; `migrations/00005_create_blogs.sql`; `migrations/00006_blog_rich_text.sql`; `internal/modules/blogs/content.go`; `internal/config/config.go`; and `internal/platform/cloudinary/cloudinary.go`. The guide is self-contained; these paths are provenance, not required frontend dependencies.

### Contact email ownership and duplicate protection

Only the Go contact service sends contact notifications. The Next.js `/api/contact` route forwards one request to `POST /api/v1/contact`; it must not send a second notification or a fallback email. Keep `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `ADMIN_NOTIFICATION_EMAIL` exclusively in the backend environment. All three absent disables notification delivery; partial configuration fails startup. Sender/recipient come from backend configuration, subject is fixed, and content is plain text generated from the saved enquiry. Public callers cannot choose recipient, subject or HTML.

The service validates and rate-limits public submissions, persists the enquiry, then makes one bounded notification attempt. Invalid/honeypot submissions and failed inserts send no email; admin CRUD sends no notifications. Delivery failure is logged safely and the saved submission still returns 201. There are no automatic delivery retries.

Resend receives `Idempotency-Key: contact-enquiry/<persisted-enquiry-UUID>`. Repeated provider requests for the same enquiry and payload are deduplicated within [Resend's 24-hour window](https://resend.com/blog/engineering-idempotency-keys). This is not contact-request idempotency: separate successful POSTs create separate enquiries and keys, even with identical form contents. The frontend's submit lock prevents simultaneous clicks; its legacy `submissionId` is not part of the Go API contract. Do not automatically retry an ambiguous contact POST expecting deduplication.

The HTTP request/response contract is unchanged. Behind the Next.js proxy, Go currently rate-limits the proxy's IP because forwarded IP headers are deliberately untrusted; visitors through one proxy share that limiter.

## Admin security and branded email (migration 00007)

Apply migrations 00001–00007 before starting this backend. Version 00007 adds
admin_users.session_version and admin_security_challenges. Deploy frontend and
backend together. Previously issued JWTs without a session version are rejected
at rollout. Every production JWT verification checks the active account and
current version; password updates increment it transactionally.

Backend-only configuration: SECURITY_ADMIN_ID is the UUID of the one recovery
administrator. SECURITY_TOKEN_KEY is an independent random secret of at least
32 bytes (different from JWT_SECRET). Configure both plus RESEND_API_KEY,
RESEND_FROM_EMAIL and ADMIN_NOTIFICATION_EMAIL to enable security endpoints.
With both security variables absent these endpoints are disabled. Security emails
always go to info@grosbyte.com, never to a caller-selected address. Secure this
mailbox independently with MFA, restricted delegates, and an audited recovery
process before enabling password recovery. No live delivery was performed by tests.

All endpoints below are POST, relative to /api/v1, and require the existing exact
Origin and X-CSRF-Protection: 1 headers. Responses retain the data/error envelope.

| Endpoint | JSON input | Access |
| --- | --- | --- |
| /admin/security/password/request | {"current_password":"..."} | Active authenticated admin; verifies current password |
| /admin/security/password/complete | {"challenge_id":"UUID","code":"012345","new_password":"...","confirmation":"..."} | Same authenticated admin |
| /auth/password/reset/request | {} | Public; fixed configured account only |
| /auth/password/reset/complete | Same completion fields | Public; fixed recovery account only |

Successful request responses include challenge_id and retry_after:60. Reset
requests use the same generic HTTP 200 response for missing/inactive accounts,
account cooldowns and delivery failures; challenges returned in these cases may
be deliberately unusable. Invalid completion returns a generic 400. Successful
completion returns 200, clears the cookie, and requires sign-in again. Existing
per-IP throttling also applies (429).

Codes are cryptographically generated six-digit strings, HMAC-SHA256 protected
at rest, expire after five minutes, allow five attempts, and are single-use.
Account-row locks serialize issuance/completion. One challenge per account means
resending replaces the previous challenge. Persistent account limits enforce a
60-second cooldown and five sends per hour shared across change/reset workflows.
Challenges are unusable until delivery is accepted. Failed verification delivery invalidates that challenge but retains its send
budget. Passwords must match and be 12–72 UTF-8 bytes; bcrypt hashes are stored.

The frontend adds /admin/security and /admin/forgot-password, with resend cooldown,
password visibility controls, and no localStorage credential persistence.

All five email variants use escaped branded HTML plus plain text, with no external
logo dependency. Public enquiries are saved first, then admin notification and
customer acknowledgement are attempted independently. Stable idempotency keys are
contact-enquiry/{id} and contact-acknowledgement/{id}. Honeypots and admin-created
enquiries send neither acknowledgement nor notification. Delivery failures are
logged without message content or personal data and do not undo a saved enquiry.
Security message keys are security-{change|reset|changed}/{challenge_id}.

The database security integration test covers expiry, attempt exhaustion, replay,
concurrent completion and failed delivery, but remains behind the existing
GROSBYTE_INTEGRATION_TEST opt-in destructive disposable-database harness. Do not
run it against production. Unit/provider/browser tests use mocks. Deployment must
verify migration state, recovery account ownership, mailbox controls and provider
sender verification. Shared proxy-IP rate limiting remains a deployment concern;
the new database-backed account email budget does not rely on forwarded IPs.
