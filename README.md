# ETF Portfolio Calculator

A browser-based tool for long-term ETF investors. You enter your holdings, your target allocation
and how much new money you want to invest. It tells you which ETFs to buy and how many shares, so
your portfolio ends up as close as possible to your target, without selling anything.

It runs entirely in your browser. Your data stays in your browser's local storage.

> Status: early development. See [docs/implementation-plan.md](docs/implementation-plan.md).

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

## Build

```bash
npm run build        # type check and build into dist/
npm run preview      # serve the production build locally
```

## Deployment

The app will be deployed to GitHub Pages by a GitHub Actions workflow. Setup comes in a later
milestone.

## Documentation

- [Requirements](docs/requirements.md)
- [Implementation plan](docs/implementation-plan.md)
