# Replace the website’s Go backend with Company OS

The current public pages already use the Go website contract. Point their server-side API base at Company OS to switch the backend while preserving the published frontend.

| Production Vercel setting | Value                                                                   |
| ------------------------- | ----------------------------------------------------------------------- |
| `API_BASE_URL`            | The verified HTTPS Company OS API endpoint ending in `/api/v1`.         |
| `FRONTEND_URL`            | `https://www.grosbyte.com`, the browser origin after the apex redirect. |
| `COMPANY_OS_ADMIN_URL`    | The verified Company OS dashboard URL ending in `/website`.             |

Allow the browser origin in the Company OS API’s `CORS_ORIGIN`. The browser origin for submissions is separate from the SEO canonical origin. Preserve the established canonical URLs. Set these variables together for the deployment. With Company OS enabled, `/admin` and its legacy pages redirect to Company OS, and the website proxy stops forwarding old admin sessions and actions. The public contact proxy still makes a single request to the active backend.

## Staging and cutover

1. Deploy the Company OS API, run its Website database migration, and rehearse the Go data import from a backup. Verify counts and author mappings and confirm imported Cloudinary files are accessible. Recreate any bundled blog URLs needed by the public site using the legacy blog import if they were absent from Go.
2. Configure the Company OS API with the existing website Cloudinary environment and production Resend credentials. Hold production traffic on the current deployment while checking a Vercel preview with its own matching allowed origin.
3. In the preview, check a published article, an unpublished slug, cover and inline images, the sitemap, the existing service redirects, the admin redirect, and the contact form. Verify that a synthetic enquiry is stored once in Company OS and produces the expected notifications.
4. Immediately before the switch, pause Go admin edits and reconcile any records created after the rehearsal. Preserve the current live Vercel deployment and environment values for rollback. Switch the production site only after checking the live Company OS endpoint and migrated data.
5. Verify the same flows on the live hostname and monitor submissions. The Go deployment and data remain available during the rollback window. Any enquiries collected after the switch must be reconciled if rolling back.

To roll back, restore the prior Vercel deployment and API/origin values, and clear the Company OS admin setting. Email delivery belongs only to the backend accepting enquiries.

## Verify the live switch

After deployment, run the read-only cutover check with the production website origin, NestJS API base, and Company OS Website dashboard URL:

```sh
node scripts/verify-company-os-cutover.mjs https://www.grosbyte.com "$COMPANY_OS_API_BASE" "$COMPANY_OS_DASHBOARD_URL"
```

The check expects a direct admin redirect, checks that the legacy auth endpoint is disabled, and checks database readiness, public settings, SEO, published blogs, and the sitemap. Verify enquiry delivery in staging using the procedure above.
