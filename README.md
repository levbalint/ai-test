# ETF Portfolio Calculator

A browser-based tool for long-term ETF investors. You enter your holdings, your target allocation
and how much new money you want to invest. It tells you which ETFs to buy and how many shares, so
your portfolio ends up as close as possible to your target, without selling anything.

It runs entirely in your browser. Your data stays in your browser's local storage.

**Live app:** https://levbalint.github.io/ai-test/

> Status: MVP complete (December 2026). See [docs/implementation-plan.md](docs/implementation-plan.md).

_This is a mathematical allocation tool, not financial advice._

## Requirements

- Node.js 22 or newer
- npm

## Installation

```bash
git clone https://github.com/levbalint/ai-test.git
cd ai-test
npm install
npx playwright install chromium   # only needed for end-to-end tests
```

## Development

```bash
npm run dev          # start the dev server at http://localhost:5173
npm run typecheck    # TypeScript check
npm run lint         # ESLint
npm run format       # format all files with Prettier
```

## Testing

```bash
npm test             # unit and component tests (Vitest)
npm run test:watch   # same, in watch mode
npm run test:e2e     # end-to-end tests (Playwright, desktop and mobile)
```

- Unit tests cover the calculation engine (including a brute-force optimality check), the
  domain rules and storage. Component tests cover the screens.
- End-to-end tests in [e2e/](e2e/) cover the main user journeys: building a portfolio, editing
  and removing ETFs, foreign currencies, reloading, reset and keyboard-only use.

```bash

```

## Build

```bash
npm run build        # type check and build into dist/
npm run preview      # serve the production build locally
```

## Deployment

The app is a static site hosted on **GitHub Pages**, free for public repositories.

- Every push to `main` runs [.github/workflows/deploy.yml](.github/workflows/deploy.yml): it
  installs dependencies, runs the type check, lint and unit tests, builds, and publishes `dist/`.
  If any check fails, nothing is published and the live site stays as it was.
- To publish without a code change, use **Actions → Deploy to GitHub Pages → Run workflow**.
- Production builds use the base path `/ai-test/` (see `vite.config.ts`). If the repository is
  renamed, change it there too.
- One-time setup (already done): **Settings → Pages → Source: GitHub Actions**.

To check a production build locally:

```bash
npm run build
npm run preview      # opens http://localhost:4173/ai-test/
```

## Documentation

- [Requirements](docs/requirements.md)
- [Implementation plan](docs/implementation-plan.md)
- [Calculation engine](docs/calculation-engine.md)
