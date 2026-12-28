# Invoice Generator

A simple, professional, and free open-source invoicing web application built for freelancers, designers, developers, agencies, and small businesses.

Create, manage, preview, print, and download multi-page A4 PDF invoices directly in your browser — with zero sign-up barriers and local-first privacy.

## Features

- **Dashboard Overview**: Live statistics computed directly from saved invoices (total, paid, pending, and overdue counts) with currency-grouped totals so different currencies are never erroneously summed together.
- **Invoice Creation & Live A4 Preview**: Split-screen editor (desktop) and tabbed Editor / Preview switcher (mobile/tablet) with real-time updates as you type.
- **Business & Client Details**: Full contact fields, optional tax registration IDs (GSTIN, VAT, EIN), logo upload with automatic resize and aspect-ratio preservation, and quick-fill from previously saved clients.
- **Accurate Calculations**: Decimal-safe line item math, reorderable line items, percentage or fixed discounts (capped at subtotal), configurable tax label and rate, and grand total calculation.
- **Multi-Currency Support**: Locale-aware formatting for **INR**, **USD**, **EUR**, **GBP**, **CAD**, and **AUD**.
- **Vector PDF Generation & A4 Printing**: Multi-page A4 PDF downloads powered by `jsPDF` and `jspdf-autotable`, plus a clean `@media print` stylesheet for native browser A4 printing.
- **Invoice Management**: Save, edit, duplicate, delete (with accessible confirmation modal), search, filter by status or currency, sort, mark as paid/pending, automatic overdue detection, and CSV export.
- **Settings & Data Portability**: Saved business profile, logo manager, customizable invoice numbering prefix/sequence/padding, default payment terms/tax/notes, full JSON backup export/import, and local data reset.
- **Privacy-First Local Persistence**: All invoices and preferences are stored locally in the browser (`localStorage`). No external database or paid service is required.

## Screenshots

Screenshots can be added to `docs/screenshots/` after running the app locally:

- `Dashboard` — Summary metrics, search, status filters, and recent invoices
- `Invoice Editor` — Split-screen editing with live A4 preview
- `Invoice Preview` — Printable A4 sheet and PDF export toolbar
- `Settings` — Business profile, numbering sequence, and JSON backup controls

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8
- **Styling**: Tailwind CSS v4
- **Icons**: Lucide React
- **Typography**: Plus Jakarta Sans, DM Sans, IBM Plex Mono
- **PDF Engine**: `jsPDF` + `jspdf-autotable`
- **Testing & CI**: Vitest + GitHub Actions (`.github/workflows/ci.yml`)
- **Persistence**: Browser `localStorage` with schema validation and JSON backup/restore (`src/services/storage.ts`)

> **Privacy & Backup Note:** All invoices and settings stay in your browser's `localStorage` — no external database or server receives your data. Clearing browser data or changing devices removes local invoices, so export a JSON backup regularly from **Settings**.

## Installation

Prerequisites: **Node.js 20+** (Node 22 recommended) and **npm**.

1. Clone the repository:

   ```bash
   git clone https://github.com/hariomchandrawanshi/invoice-generator.git
   cd invoice-generator
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

## Local Development

Start the development server:

```bash
npm run dev
```

Run type-checking:

```bash
npm run lint
```

Run the automated unit test suite:

```bash
npm test
```

Run all verification checks (type-check, unit tests, and production build):

```bash
npm run check
```

Create a production build:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

## Project Structure

```text
src/
  components/
    ConfirmDialog.tsx      # Accessible confirmation modal
    DashboardView.tsx      # Summary strip, filters, recent invoices, empty state
    InvoiceDetailView.tsx  # Single-invoice A4 viewer & action bar
    InvoiceEditor.tsx      # Split-screen invoice creation/editing form
    InvoicePreview.tsx     # Reusable A4 sheet preview
    InvoicesView.tsx       # Full invoice directory with CSV export
    InvoiceTable.tsx       # Responsive table (desktop) & list (mobile)
    SettingsView.tsx       # Profile, logo, numbering, backup export/import
    StatusLabel.tsx        # Accessible unboxed status label
    Toast.tsx              # Transient notification banner
  i18n/
    en.ts                  # Localization-ready English string dictionary
  services/
    pdf.ts                 # Multi-page vector A4 PDF generator
    storage.ts             # localStorage abstraction & JSON backup helpers
  test/
    dates.test.ts          # Date arithmetic, payment terms & overdue tests
    money.test.ts          # Decimal math, discount, tax & currency tests
    storage.test.ts        # Persistence, backup & security validation tests
    validation.test.ts     # Form validation & duplicate number tests
  types/
    invoice.ts             # Shared TypeScript interfaces
  utils/
    dates.ts               # Local-timezone date math & overdue detection
    exportCsv.ts           # Spreadsheet-ready CSV exporter
    logo.ts                # Logo validation & aspect-preserving PNG resizing
    money.ts               # Decimal-safe invoice totals & currency formatting
    sampleInvoice.ts       # Optional user-triggered sample invoice builder
    validation.ts          # Client-side form validation rules
  App.tsx                  # App shell, navigation & state coordination
  index.css                # Tailwind v4 tokens & @media print A4 rules
  main.tsx                 # React entry point
```

## Deployment

This application builds as a static single-page application (`dist/`) and works with any static host:

- **Google Cloud Run**: Publish directly from Google AI Studio or deploy the built `dist/` bundle via a static server container.
- **GitHub Pages**: Build with `npm run build` and deploy the `dist/` directory. If hosting at a project subpath (e.g., `/invoice-generator/`), configure `base: '/invoice-generator/'` in `vite.config.ts`.

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

See [ROADMAP.md](ROADMAP.md) for planned improvements and [CHANGELOG.md](CHANGELOG.md) for release notes.

## License

This project is licensed under the [MIT License](LICENSE).
