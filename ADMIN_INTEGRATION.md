# Admin integration

## Local setup

Copy `.env.example` into your local environment and set `API_BASE_URL` to the Go backend URL including `/api/v1`. Set `FRONTEND_URL` to the exact browser-facing origin and use the same value on the backend. Public metadata falls back to the existing site defaults when the backend is absent or unavailable; admin and contact operations fail visibly rather than simulating success. No backend credentials or Cloudinary secrets are needed in the frontend.

Use `npm run dev`, then visit `/admin/login` with an existing active backend admin account. Production requires HTTPS and the Go backend's production cookie configuration. `NEXT_PUBLIC_SITE_URL` supplies admin canonical metadata. The existing optional CDN variables remain supported. Frontend Resend credentials are no longer used; enquiry persistence and email delivery belong to Go.

## Architecture and security

Public pages now live in `src/app/(public)` with unchanged URL paths and styles. Administration uses `src/app/admin`, interactive components in `src/components/admin`, and typed clients in `src/lib/api`. Blogs and Categories use the same protected dashboard and typed client. Public articles come exclusively from the backend published-blog endpoints.

Browser requests use `/api/backend/*`, include credentials, and send `X-CSRF-Protection: 1` on mutations. The proxy allowlists the documented routes/methods, bounds streamed bodies, rejects mismatched Origin/CSRF headers, and forwards only the backend session cookie. It supplies the configured Origin to Go and preserves HttpOnly, host-only Set-Cookie responses, including deletion. The backend JWT is never returned to JavaScript or persisted in browser storage. Cookies are hosted on the frontend origin through this proxy, so separate backend hosting does not rely on cross-site browser cookies.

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

The backend's `/services` key refers to a redirect, not a separate published page. Its three pillar service keys also use `/services/...` paths that redirect to root-level pages here. Public canonical metadata normalizes these aliases to the existing routes. Overrides for the redirect-only `services` key are editable but have no independently rendered page. Existing redirect destinations are preserved and configured as explicit 301s. The sitemap excludes redirecting, admin, API and noindex routes, and includes backend published blog entries that permit indexing and use the current canonical URL. Search/social previews are illustrative. The API’s hardcoded legacy `/logo.png` and `/icons/logo-removebg.png` fallback URLs are mapped to this repository’s existing brand assets; uploaded Cloudinary URLs are preserved.

## Verification

Run `npm run build`, `npm test`, `npm run lint`, and `node_modules/.bin/tsc --noEmit`. Contact tests use mocked backend responses and cover exact field mapping, validation, bounded bodies, CSRF/Origin enforcement, cookie forwarding/deletion, API allowlisting, multipart forwarding, failures and rate limits. SEO tests inspect actual `.next` build output. No test should mutate a live backend.

For deployment acceptance, use a disposable backend database and Cloudinary test folder to verify valid/invalid login, session expiry, settings/page overrides and inheritance, enquiry create/edit/delete, media upload/alt/delete/reference conflicts, and layouts at desktop/mobile widths. No production records or assets should be used for these checks.

### Historical Phase 1 results

- TypeScript and ESLint passed.
- Production build passed with `npm run build -- --webpack`; sandboxed Turbopack stalled, so webpack was used for verification.
- `npm test` passed: 10 contact/proxy tests, 8 admin/metadata tests, and 5 build-output SEO checks.
- Chromium browser checks against a disposable in-memory backend over local HTTPS passed: protected navigation; invalid/valid login; HttpOnly/Secure cookie establishment; logout/deletion; expired sessions; general/global/page SEO save/reset; enquiry create/edit/delete; media upload, alt edit, selection and reference conflict; desktop and 390px mobile navigation. No browser runtime errors occurred. No production data was changed.
- This checkout's installed Next.js is 16.2.10, while package.json requests 16.4.6. Playwright was missing locally and was installed only under `/tmp` for QA. Reconcile installed dependencies with the lockfile before deployment. Live Go database and Cloudinary delivery still require staging acceptance checks.


## Blogs and Categories

- `/admin/blogs` provides title search, category/status filters, pagination, edit, confirmed publish/unpublish and deletion.
- `/admin/blogs/new` and `/admin/blogs/[id]/edit` manage all documented blog fields, draft saves, publishing, publication/modification dates, featured status and SEO overrides. Drafts require title, slug, excerpt, content and category, as required by Go. Validation includes Unicode field lengths, reserved slugs and the serialized 512 KiB blog create/PATCH request limit. Mutation payloads exclude server-controlled and joined fields.
- `/admin/categories` provides create/edit/delete, duplicate-name/slug checks and explicit instructions when a category is still used by drafts or published posts.
- Legacy Markdown articles retain their editor: its toolbar inserts headings H2–H6, emphasis, lists, links, images, quotes, tables and horizontal rules. Edit/preview modes share the same `react-markdown` and `remark-gfm` renderer as public articles; HTML is disabled and URL protocols are restricted. Cloudinary uploads and selection reuse the Media Library. No font-size or color controls are added.
- Forms protect unsaved edits on link navigation and tab closure; Back/Forward cancellation also uses the Navigation API in supporting browsers. Backend errors and session-expiry behavior use the existing shared client.
- `/blogs` supports backend search, category filters, pagination and featured articles. The existing homepage blog section uses featured articles. Detail pages use related articles, cover images, publication dates and backend-resolved SEO. No sample article is used as a fallback. An unavailable optional homepage article section is omitted; article-page failures use the existing retry boundary.
- Blog reads and the sitemap are uncached to avoid serving an unpublished article from a stale Next data cache. Settings retain their existing five-minute revalidation. The sitemap traverses all published pages and checks article indexing/canonical metadata. Detail metadata uses an absolute resolved title to avoid applying the title template twice.

Run `npx playwright install chromium` once for browser tests. `npm test` includes contact/proxy tests, typed client/validation tests, SEO checks against the production build and fixture-backed Playwright checks. Dynamic pages are served from `.next` against an isolated local HTTP backend fixture; no test writes production data. Production builds require an HTTPS `FRONTEND_URL`; a development HTTP origin in `.env` is not valid for production. Live Go persistence and Cloudinary provider delivery still require staging acceptance with disposable records/assets.


## Tiptap rich text (v1)

New articles use the visual Tiptap editor and persist `editor.getJSON()` as the object `content_json` with `content_format: "tiptap_json_v1"`. Markdown articles keep their original editor and exact Markdown source until the admin previews and explicitly applies conversion. No background conversion runs. A conversion preview lists differences; HTML is omitted, code becomes plain text, and image URLs must exactly match an existing Media Library asset or become an explanatory placeholder. The backend's preserved `original_markdown` is shown read-only and is never sent in mutations.

The extension schema matches the updated API guide: paragraphs, H1–H6, bold/italic/underline/strike, hexadecimal colors and highlights, lists, safe links, blockquotes, alignment, tables, separators, hard breaks and tracked block images. Code/codeBlock are disabled; unsupported table-cell alignment and link-title attributes are removed. Undo/redo and standard formatting shortcuts are enabled. Body H1 stays H1 in both editor and public renderer.

Images are uploaded/selected through the existing Media Library. Image nodes retain `mediaId` and use the library's secure URL for preview; successful saves reload the canonical JSON returned by Go. Pasted URL-only/HTML images are not imported into the editor. Public content uses an allowlisted JSON-to-React renderer, escaped text, validated attributes/protocols and the same rich-content typography. Rich JSON never falls back to Markdown. The table of contents and reading time derive from rich nodes.

Client validation checks the schema, 256 KiB compact document limit, 5000 nodes, depth 32, 100000 text characters, 100 images and table grids/spans. Only POST `/admin/blogs` and PATCH `/admin/blogs/:id` have a 512 KiB proxy limit; other JSON endpoints keep their original limits. The backend remains authoritative for media existence and final size after URL resolution.

The frontend API guide was synchronized from the updated backend guide. Deploy against the backend rich-text migration described there. Tests use isolated fixtures for rich formatting/JSON persistence, image upload/selection, Markdown editing/conversion, safe public rendering, request limits and existing blog/auth/SEO regressions. They do not mutate live content or Cloudinary assets.
