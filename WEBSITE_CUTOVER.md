# Public website cutover

Set the server-only `GROSBYTE_WEBSITE_API_URL` at build time and at runtime to the Company OS API base ending in `/api/v1`. With the API configured, published Company OS content is authoritative. New articles render without a public-site rebuild. The public contact proxy sends a single request to Company OS, which owns notifications and acknowledgements.

## Staging

1. Back up the Go website database and the target Company OS database. Rehearse the Company OS importer from the Go database and review its counts.
2. Preserve the public site's six bundled article URLs. Export their content with `node scripts/website-cutover.mjs export > /tmp/grosbyte-legacy-posts.json`. In Company OS, use the legacy article import command documented in its Website README. Existing matching slugs require review before cutover.
3. Allow the website deployment origin in Company OS `CORS_ORIGIN`. Set `GROSBYTE_WEBSITE_API_URL` on the staging public site. Keep production canonical values for public previews. For the automated URL verification, use a staging fixture whose canonical site origin matches the staging URL.
4. Check blog listings, newly published and unpublished article URLs, the six legacy URLs, cover and inline images, metadata, sitemap, robots, and existing permanent redirects. Run `node scripts/website-cutover.mjs verify <api-base> <site-origin>`.
5. Submit a synthetic website enquiry through staging. Confirm one record appears in Company OS. With staging Resend configured, confirm the team notification and visitor acknowledgement use the staging recipients.

## Production

Deploy Company OS with its Website migration and import from the backed-up data. For a container build, pass `--build-arg GROSBYTE_WEBSITE_API_URL=<api-base>` and set the same variable on the container. Verify that all existing slugs resolve in Company OS and configure the website origin and Cloudinary account that owns the imported assets. Deploy the public-site release with the Company OS API URL, then verify the public sitemap, article routes, and an authorised synthetic enquiry.

For rollback, redeploy the prior public-site release or restore the previous Website API base. A build and deployment with the API base unset restores the previous standalone website behavior and its original contact-email configuration. Keep a record of enquiries created during the cutover so they can be reconciled if you roll back.
