# Phase 1 admin integration

## Local setup

Copy `.env.example` into your local environment and set `API_BASE_URL` to the Go backend URL including `/api/v1`. Set `FRONTEND_URL` to the exact browser-facing origin and use the same value on the backend. Public metadata falls back to the existing site defaults when the backend is absent or unavailable; admin and contact operations fail visibly rather than simulating success. No backend credentials or Cloudinary secrets are needed in the frontend.

Use `npm run dev`, then visit `/admin/login` with an existing active backend admin account. Production requires HTTPS and the Go backend's production cookie configuration. `NEXT_PUBLIC_SITE_URL` supplies admin canonical metadata. The existing optional CDN variables remain supported. Frontend Resend credentials are no longer used; enquiry persistence and email delivery belong to Go.

## Architecture and security

Public pages now live in `src/app/(public)` with unchanged URL paths and styles. Administration uses `src/app/admin`, interactive components in `src/components/admin`, and typed clients in `src/lib/api`. Blogs and Categories are disabled navigation placeholders; existing public blog data is unchanged.

Browser requests use `/api/backend/*`, include credentials, and send `X-CSRF-Protection: 1` on mutations. The proxy allowlists Phase 1 routes/methods, bounds streamed bodies, rejects mismatched Origin/CSRF headers, and forwards only the backend session cookie. It supplies the configured Origin to Go and preserves HttpOnly, host-only Set-Cookie responses, including deletion. The backend JWT is never returned to JavaScript or persisted in browser storage. Cookies are hosted on the frontend origin through this proxy, so separate backend hosting does not rely on cross-site browser cookies.

The production cookie name is `__Host-grosbyte_admin`; development uses `grosbyte_admin`. Frontend and backend environments must agree. Protected layouts validate `/auth/me` on the server, and every data operation is independently authorized by Go. The browser rechecks sessions on focus and every minute; a 401 redirects to login. Logout errors remain visible. Go has no token revocation or refresh endpoint.

The proxy does not trust or forward arbitrary client IP headers. With Go's default per-IP limiter, requests from the same frontend server share a rate-limit bucket. Before deployment, configure a trusted reverse-proxy/IP strategy across the hosting layer and Go if individual visitor limits are required; do not blindly trust browser-supplied X-Forwarded-For.

## Implemented workflows

- `/admin`: real total enquiry count and recent enquiries.
- `/admin/settings`: company, contact and social settings; PATCH only changed fields.
- `/admin/settings/seo`: global metadata, indexing, favicon/logo/OG references.
- `/admin/settings/seo/pages`: all 14 backend page keys; full override replacement and inheritance reset.
- `/admin/enquiries`: paginated search by name/email/company.
- `/admin/enquiries/new` and `/admin/enquiries/[id]`: create, view, edit, private notes, confirmed deletion.
- `/admin/media`: pagination, JPEG/PNG upload checks, preview, metadata, alt text and confirmed deletion. Backend reference conflicts are displayed. The same selector serves global and page SEO forms.

Settings/enquiry forms warn on unsaved edits when following links or closing the tab. Backend validation messages are preserved. Mutations are never automatically retried, since uploads and enquiry creation are not idempotent.

## Public integration

The existing contact form maps its fields into the documented Go contact JSON. Submission IDs from the former email provider are not forwarded. Backend rate-limit status and Retry-After are preserved. Public settings update the existing logo, footer phone/social links, and contact information. Organization/WebSite schema, favicon, metadata, sitemap and robots use server-fetched settings with five-minute revalidation and React request deduplication. After an admin save, public changes appear on subsequent revalidation requests; no deployment is required.

The backend's `/services` key refers to a redirect, not a separate published page. Its three pillar service keys also use `/services/...` paths that redirect to root-level pages here. Public canonical metadata normalizes these aliases to the existing routes. Overrides for the redirect-only `services` key are editable but have no independently rendered page. Existing redirect destinations are preserved and configured as explicit 301s. The sitemap excludes redirecting, admin, API and noindex routes, and retains existing local blog entries. Search/social previews are illustrative. The API’s hardcoded legacy `/logo.png` and `/icons/logo-removebg.png` fallback URLs are mapped to this repository’s existing brand assets; uploaded Cloudinary URLs are preserved.

## Verification

Run `npm run build`, `npm test`, `npm run lint`, and `node_modules/.bin/tsc --noEmit`. Contact tests use mocked backend responses and cover exact field mapping, validation, bounded bodies, CSRF/Origin enforcement, cookie forwarding/deletion, API allowlisting, multipart forwarding, failures and rate limits. SEO tests inspect actual `.next` build output. No test should mutate a live backend.

For deployment acceptance, use a disposable backend database and Cloudinary test folder to verify valid/invalid login, session expiry, settings/page overrides and inheritance, enquiry create/edit/delete, media upload/alt/delete/reference conflicts, and layouts at desktop/mobile widths. No production records or assets should be used for these checks.

### Results from this implementation

- TypeScript and ESLint passed.
- Production build passed with `npm run build -- --webpack`; sandboxed Turbopack stalled, so webpack was used for verification.
- `npm test` passed: 10 contact/proxy tests, 8 admin/metadata tests, and 5 build-output SEO checks.
- Chromium browser checks against a disposable in-memory backend over local HTTPS passed: protected navigation; invalid/valid login; HttpOnly/Secure cookie establishment; logout/deletion; expired sessions; general/global/page SEO save/reset; enquiry create/edit/delete; media upload, alt edit, selection and reference conflict; desktop and 390px mobile navigation. No browser runtime errors occurred. No production data was changed.
- This checkout's installed Next.js is 16.2.10, while package.json requests 16.4.6. Playwright was missing locally and was installed only under `/tmp` for QA. Reconcile installed dependencies with the lockfile before deployment. Live Go database and Cloudinary delivery still require staging acceptance checks.
