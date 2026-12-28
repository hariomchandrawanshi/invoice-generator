# Contributing to Invoice Generator

Thank you for your interest in contributing to Invoice Generator.

## Ways to Contribute

- Report bugs using the [Bug Report template](.github/ISSUE_TEMPLATE/bug_report.md).
- Suggest improvements using the [Feature Request template](.github/ISSUE_TEMPLATE/feature_request.md).
- Improve documentation, accessibility, translations, or test coverage.
- Fix open issues and submit pull requests.

## Development Workflow

1. Fork the repository and create a feature branch from `main`:

   ```bash
   git checkout -b feat/your-feature-name
   ```

2. Install dependencies and start the development server:

   ```bash
   npm install
   npm run dev
   ```

3. Keep changes focused, readable, and consistent with existing TypeScript and Tailwind v4 conventions.

4. Before opening a pull request, run all checks:

   ```bash
   npm run check
   ```

   This runs `npm run lint` (TypeScript), `npm test` (Vitest unit tests), and `npm run build` (Vite production build).

5. Commit with clear, meaningful messages (e.g., `feat: add recurring invoice templates`, `fix: prevent rounding drift on percentage discount`).

6. Open a pull request describing what changed, why, and how you tested it.

## Code Guidelines

- Prefer small, single-purpose React components and pure utility functions.
- Use `src/utils/money.ts` for all financial calculations and formatting.
- Never commit secrets, personal API keys, or real client invoice data.
- Maintain responsive layouts and accessible keyboard/focus behavior.
