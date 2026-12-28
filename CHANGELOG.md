# Changelog

All notable changes to this project will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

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
