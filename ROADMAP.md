# Roadmap

This document tracks planned directions for Invoice Generator. Priorities may evolve based on real user feedback and open-source contributions.

## Near-Term

- Additional PDF visual templates (Classic, Minimal, Compact).
- Dedicated reusable Client Directory screen.
- Unit and component test suite (Vitest + React Testing Library).
- Embedded Unicode TTF font option in jsPDF for native `₹` symbol rendering in downloadable PDFs.

## Medium-Term

- Multi-language UI localization built on top of `src/i18n/`.
- Optional custom line-item tax rates and itemized notes.
- Recurring invoice drafts and payment reminder templates.
- Custom accent color preference for invoice headers.

## Long-Term

- Optional opt-in cloud sync backend (e.g., Firebase or self-hosted adapter) using the storage interface in `src/services/storage.ts`.
- Automated accessibility audits in GitHub Actions CI.
