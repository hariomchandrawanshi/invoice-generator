# Security Policy & Privacy Architecture

## Privacy Model (Local-First, Unencrypted Storage)

Invoice Generator runs entirely in the browser with no backend server, user accounts, or analytics scripts:

- **Zero invoice uploads**: Invoice data, client details, logos, and settings are never transmitted to an external server or API.
- **Unencrypted browser storage**: Data is persisted directly in the browser's `localStorage` in **unencrypted** JSON format. Do not store sensitive financial records on shared or public computers without clearing site data afterward.
- **Single external resource**: `index.html` loads typography stylesheets from Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`). Standard HTTP metadata (such as visitor IP address) is sent to Google Fonts, with `<meta name="referrer" content="no-referrer" />` preventing page URL leakage. No invoice content is ever included in external requests.

## Built-In Safeguards

- **Safe rendering**: All user-provided strings render via React escaped text bindings (no `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, or `eval`).
- **Logo upload validation (`src/utils/logo.ts`)**: Enforces MIME allowlist, 2 MB raw file size cap, binary header signature checks for PNG/JPEG/WebP, SVG markup screening (rejecting `<script>`, `<foreignObject>`, inline `on*=` handlers, `javascript:`, and external `href` references), canvas rasterization into PNG, and a 512 KB base64 size cap.
- **Storage & backup validation (`src/services/storage.ts`)**: Validates imported JSON backup size (max 10 MB), limits invoice count (5,000) and line items per invoice (500), enforces field length bounds, validates calendar dates, clamps negative numeric values, rejects unsafe `logoDataUrl` and website URL schemes, and deduplicates colliding invoice IDs.
- **CSV export safety (`src/utils/exportCsv.ts`)**: Prefixes direct and whitespace-obfuscated formula triggers (`=`, `+`, `-`, `@`, tab, CR) with a single quote before RFC-4180 escaping.
- **PDF export safety (`src/services/pdf.ts`)**: Strips invisible ASCII control characters, re-verifies logo data URLs before embedding, uses plain text (never clickable injected URI annotations), and sanitizes output filenames with a safe fallback (`invoice.pdf`).

## HTTPS & Deployment Security Headers

Always serve production builds over **HTTPS**:

- **Google Cloud Run**: HTTPS is enforced automatically on `*.run.app` and configured custom domains.
- **GitHub Pages**: Enable **Enforce HTTPS** in repository **Settings → Pages**.
- **Static hosts supporting `_headers`** (e.g., Netlify, Cloudflare Pages): `public/_headers` is copied into `dist/_headers` during `npm run build` and sets:
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: no-referrer`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`

> Note: Hosts such as GitHub Pages do not apply `_headers` automatically. If deploying behind your own reverse proxy or CDN, apply equivalent HTTPS and response headers at the server layer.

## Known Limitations

- No application-level encryption is applied to `localStorage` or exported JSON backup files.
- Browser extensions or local malware with access to the browser profile can read `localStorage`.
- Clearing browser site data removes local invoices permanently unless a JSON backup was exported beforehand.
- No software can be guaranteed completely secure; review dependencies regularly and keep Node.js and browsers updated.

## Reporting a Vulnerability

If you discover a security or privacy issue, please avoid posting sensitive exploit details or real financial data in public issues. Report it directly through the repository owner's contact channel listed on GitHub and include reproduction steps and affected file/version details.
