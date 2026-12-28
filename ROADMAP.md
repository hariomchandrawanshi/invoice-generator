# Roadmap

This document tracks planned directions for Invoice Generator. Priorities may evolve based on real user feedback and open-source contributions.

## v0.2.0 Development Release Plan (`0.2.0-dev.0` → `0.2.0`)

Current status: **In development — audit and foundation complete; ready for final manual review before tagging `v0.2.0`.**

### Completed in `0.2.0-dev.0`
- [x] Rename package to `invoice-generator` and remove unused template dependencies.
- [x] Set up Vitest unit test suite covering math, dates, validation, storage, backups, logo checks, and CSV export.
- [x] Add GitHub Actions CI running type-check, tests, and production build on PRs.
- [x] Harden logo upload validation, backup JSON sanitization, CSV formula neutralization, and multi-page PDF text wrapping.
- [x] Add unsaved-changes guard, smart invoice numbering advancement, payment-term-preserving duplication, and backup/privacy warnings.
- [x] Add keyboard activation on desktop invoice table rows.

### Remaining Before Tagging `v0.2.0`
- [ ] Sync audited changes to `hariomchandrawanshi/invoice-generator` on GitHub and confirm green CI run.
- [ ] Update GitHub repository **About** description to match React, TypeScript, Vite, and Tailwind CSS.
- [ ] Run manual cross-browser QA (Chrome, Firefox, Safari/mobile) covering create, edit, duplicate, logo upload, Print A4, and multi-page PDF download.
- [ ] Capture clean screenshots for `docs/screenshots/` and link them in `README.md`.
- [ ] Bump version to `0.2.0`, finalize `CHANGELOG.md` release date, and tag the release after owner review.

## Near-Term (v0.3.x)

- Additional PDF visual templates (Classic, Minimal, Compact).
- Dedicated reusable Client Directory screen.
- Component integration tests with React Testing Library.
- Embedded Unicode TTF font option in jsPDF for native `₹` symbol rendering in downloadable PDFs.

## Medium-Term

- Multi-language UI localization built on top of `src/i18n/`.
- Optional custom line-item tax rates and itemized notes.
- Recurring invoice drafts and payment reminder templates.
- Custom accent color preference for invoice headers.

## Long-Term

- Optional opt-in cloud sync adapter using the storage interface in `src/services/storage.ts`.
- Automated accessibility checks in GitHub Actions CI.
