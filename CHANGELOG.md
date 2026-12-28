# Changelog

All notable changes to this project will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased] - 0.2.0-dev.0

### Added
- Automated unit test suite powered by **Vitest** (`src/test/`) covering financial math, discounts, tax, currency formatting, date/overdue helpers, validation, `localStorage` persistence, backup import/export, logo URL checks, and CSV escaping.
- GitHub Actions CI workflow (`.github/workflows/ci.yml`) running type-check, unit tests, and production build on pushes and pull requests.
- `npm test`, `npm run test:watch`, and `npm run check` scripts in `package.json`.
- Unsaved-changes protection in `InvoiceEditor` (`beforeunload` browser prompt and in-app confirmation modal on navigation).
- Explicit local-storage privacy and backup warning in **Settings** and `README.md`.
- Keyboard activation (`Enter` / `Space` + focus ring) on desktop invoice table rows.
- Documentation improvement issue template (`.github/ISSUE_TEMPLATE/documentation.md`).

### Changed
- Renamed `package.json` from `react-example` to `invoice-generator` with development version `0.2.0-dev.0`.
- Removed unused template dependencies (`@google/genai`, `dotenv`, `express`, `@types/express`).
- Duplicating an invoice now preserves the source invoice's payment terms when calculating the new due date instead of hardcoding 30 days.
- Creating a new invoice with a matching prefix and higher sequence number now advances `nextNumber` to prevent future collisions.
- Clarified sample bank routing placeholder (`EXAMPLE00`) in `src/utils/sampleInvoice.ts`.

### Fixed
- Rejected unsafe/unrasterized logo payloads during upload (`src/utils/logo.ts`) and strictly validated `logoDataUrl` on `localStorage` load and JSON backup import (`src/services/storage.ts`).
- Neutralized spreadsheet formula prefixes (`=`, `+`, `-`, `@`, tab, CR) during CSV export (`src/utils/exportCsv.ts`).
- Capped JSON backup imports at 10 MB and deduplicated colliding invoice IDs on import.
- Made PDF Payment Information and Notes blocks page-break-aware while reusing existing continuation pages so long text never clips or inserts blank pages (`src/services/pdf.ts`).
- Added business email and website validation before saving **Settings**.

## [0.1.0] - 2026-12-27

### Added
- Dashboard with real-time invoice counts and currency-grouped totals.
- Full invoice creation and editing workflow with live A4 preview.
- Business details with aspect-preserving logo upload (PNG, JPG, WebP, SVG).
- Client details with quick-fill autocomplete from previously saved invoices.
- Multi-item line editor with reordering, quantity/unit-price math, discounts (% or fixed), and configurable tax label/rate.
- Multi-currency support: INR, USD, EUR, GBP, CAD, and AUD.
- Multi-page vector A4 PDF generation using `jsPDF` and `jspdf-autotable`.
- Native A4 browser print stylesheet (`@media print`).
- Invoice management: save, edit, duplicate, delete with confirmation modal, search, status/currency filters, sorting, mark paid/pending, automatic overdue detection, and CSV export.
- Settings screen for business profile, logo, numbering sequence, defaults, JSON backup export/import, and local data reset.
- Localization-ready English string dictionary (`src/i18n/en.ts`).
- Open-source documentation (`README.md`, `LICENSE`, `CONTRIBUTING.md`, `ROADMAP.md`) and GitHub issue/PR templates.
