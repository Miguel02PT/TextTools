# TextToools

Simple tools for working with text. Count, clean, format, and analyze text directly in your browser.

## Getting started

Requirements: Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

Vite prints the local URL when the development server starts.

## Available scripts

- `npm run dev` — start the local development server
- `npm run build` — run TypeScript checks and create a production build
- `npm run preview` — preview the production build locally
- `npm run lint` — run Oxlint
- `npm test` — run the test suite

## Privacy

Text processing runs in the browser. Text entered into the tools is not sent to a server.
Contact and bug-report forms are present but their send action is disabled until a form
delivery service is chosen and configured.

## Search pages

The production build pre-renders English, Simplified Chinese, Spanish, and Brazilian
Portuguese pages for the home page, each tool, the FAQ, About, Privacy, Terms, Contact,
Report a bug, and the blog. Blog articles are also pre-rendered in all four languages.
Localized pages use `/zh-cn/`, `/es/`, and `/pt-br/` path prefixes, emit reciprocal
`hreflang` links, and appear in `sitemap.xml`. The English home page remains the default;
supported browser languages may receive a dismissible suggestion to switch languages, but
the site never redirects automatically.

The default canonical URL, sitemap, robots.txt, and production asset base target the live
custom domain, `https://texttoools.com/`. When deploying to another host or path, set
`SITE_URL` to the public site root before building. Its URL path also configures Vite's
production asset base:

```powershell
$env:SITE_URL = "https://texttoools.com/"
npm run build
```

For Cloudflare Pages, use `npm run build` as the build command and `dist` as the build
output directory. The build also includes Cloudflare Pages response headers and a custom
404 page. The project requires Node.js 20.19+ or 22.12+. After the site is publicly
accessible, submit its `sitemap.xml` URL to Google Search Console.

If the initial application or locale module fails to load, the pre-rendered page displays
a warning and offers a manual reload. This does not prevent deployment or network errors;
reloading can discard text entered before the application started.

## Contact form configuration

The Contact and Report a bug forms stay disabled until the client and server are configured.
The Cloudflare Pages Function at `functions/api/contact.ts` checks the request origin,
validates and limits the submitted fields, verifies a Cloudflare Turnstile token, and sends
the message through Resend. It does not store messages in a TextTools database.

Set these build-time variables in Cloudflare Pages before building:

- `VITE_CONTACT_FORM_ENDPOINT=/api/contact`
- `VITE_TURNSTILE_SITE_KEY` to the public site key for the production Turnstile widget

Set these variables for the Pages Function runtime. Store the two keys as secrets, not in
the repository or in `VITE_*` variables:

- `ALLOWED_ORIGIN` to the canonical site origin, such as `https://texttoools.com`
- `CONTACT_FROM` to an address on the verified sending domain
- `CONTACT_RECIPIENT` to the mailbox that should receive submissions
- `TURNSTILE_SECRET_KEY` (secret)
- `RESEND_API_KEY` (secret)

Configure all runtime values before setting the build-time variables; the form UI is enabled
by the latter, while the endpoint returns an error if any server setting is missing. Resend
requires verifying a domain through DNS. Its free plan currently allows 3,000 emails per
month, capped at 100 per day; Cloudflare Pages Functions share a free allowance of 100,000
requests per day, and Turnstile is free. Provider limits and terms can change, so confirm
them before setup. Do not upgrade or add billing details without explicit approval.

Before enabling production delivery, ensure the Privacy page accurately describes the
providers and data sent by the forms. That factual update is separate from the broader
Privacy/Terms review.

## Newsletter configuration

The blog newsletter uses Brevo's double opt-in contact flow. The signup form stays
unavailable until its build-time variables are set, and the Pages Function returns an error
unless its runtime secrets and IDs are configured. Subscribers are added to the Brevo list
only after they confirm the email; future campaigns are created and sent from Brevo, not
from the TextToools app.

Create a Brevo mailing list and a double opt-in email template. The template's confirmation
button must use `{{ params.DOIurl }}`. Verify the sender/domain in Brevo before sending any
campaigns. The Free plan currently has no credit-card requirement and allows up to 300
emails per day after sending approval; provider limits can change. Do not select paid
features or add billing details without explicit approval.

Set these build-time variables in Cloudflare Pages:

- `VITE_NEWSLETTER_FORM_ENDPOINT=/api/newsletter`
- `VITE_TURNSTILE_SITE_KEY` to the public site key for the production Turnstile widget

Set these Pages Function runtime values, keeping the API key as a secret:

- `ALLOWED_ORIGIN` to the canonical site origin
- `TURNSTILE_SECRET_KEY` (secret)
- `BREVO_API_KEY` (secret)
- `BREVO_LIST_ID` to the numeric ID of the newsletter list
- `BREVO_DOI_TEMPLATE_ID` to the numeric ID of the double opt-in email template

The subscriber email is sent only to Brevo for confirmation and newsletter delivery. The
site verifies consent, same-origin requests, and Turnstile before requesting a double
opt-in. After configuring the values, rebuild and deploy, then test a signup and unsubscribe
using an address you control. The Privacy page describes this processing and links to
[Brevo's privacy policy](https://www.brevo.com/legal/privacypolicy/).
