# CLAUDE.md

Instructions for Claude Code in this repository.

## Project

ETF Portfolio Calculator: a client-side web app that splits a new investment across existing ETF
holdings so the portfolio ends up as close as possible to its target allocation. No backend.

- Requirements: [docs/requirements.md](docs/requirements.md). Treat it as the source of truth, and don't edit it without asking.
- Plan and milestones: [docs/implementation-plan.md](docs/implementation-plan.md)
- Calculation rules: [docs/calculation-engine.md](docs/calculation-engine.md)

## Stack

React 19, TypeScript 6 (strict), Vite 8, Tailwind CSS 4 (`@tailwindcss/vite`), Vitest 5 + React
Testing Library, Playwright (Chromium), ESLint 10 (flat config), Prettier, npm. Recharts 3 for charts.
Hosting: GitHub Pages (public repo `levbalint/ai-test`).

## Commands

| Command             | What it does                                  |
| ------------------- | --------------------------------------------- |
| `npm run dev`       | Dev server at http://localhost:5173           |
| `npm run typecheck` | TypeScript check (no output files)            |
| `npm run lint`      | ESLint                                        |
| `npm run format`    | Prettier, writes changes                      |
| `npm test`          | Unit and component tests (Vitest, single run) |
| `npm run test:e2e`  | Playwright tests (starts the dev server)      |
| `npm run build`     | Type check + production build into `dist/`    |

Before calling a task done, run: `npm run typecheck && npm run lint && npm test && npm run build`,
plus `npm run test:e2e` when UI behavior changed.

## Architecture (target layout)

```
src/
  domain/      types, currencies, FX conversion, portfolio math, validation (pure TS)
  engine/      allocation optimizer (pure TS, no React)
  storage/     versioned localStorage format + migrations
  state/       useReducer + Context, autosave
  components/  React UI
e2e/           Playwright specs
```

- Business logic in `domain/` and `engine/` must not import React or touch the DOM or `localStorage`.
- Validation returns lists of errors; it does not throw for user input.
- State: `useReducer` + Context. No Redux or Zustand, and no zod. Validate stored data by hand.

## Calculation rules (summary, see the plan for details)

- **Invest all you can:** a purchase must be complete (no further step of any eligible ETF fits).
- Among complete purchases: minimize the sum of squared allocation gaps; tie-break on less leftover cash.
- Never sell, never go negative, never exceed the budget, respect whole-share and fractional precision.
- Full description: [docs/calculation-engine.md](docs/calculation-engine.md). Keep it in sync with `src/engine/`.
- Money is compared as integers in the base currency's minor unit. Costs are rounded **up** so the
  budget check can never be undercut by floating-point error. Shares are integers of the tradable step.
- Leftover cash is not part of the allocation. No fees or FX spreads.

## Conventions

- Prettier: single quotes, 100 columns. Run `npm run format` after edits.
- `docs/requirements.md` is excluded from Prettier. Keep the user's text as written.
- Tests live next to the code as `*.test.ts(x)`; e2e tests in `e2e/`.
- Import test helpers from `vitest` explicitly (no globals).
- Prefer small pure functions and small components. Don't add dependencies without asking.

## Workflow

- Solo project: work directly on `main`. No branches, no PRs.
- Run tests, lint, type checks, builds and the dev server freely.
- **Ask first** before installing packages, deleting files, committing or pushing.
- Work milestone by milestone (see the plan); keep changes small and verifiable.
- Commit messages end with the Co-Authored-By line for Claude.

## Known decisions

- `eslint-config-prettier` was blocked by the machine's package security check (flagged as malware) and
  is not used. The configs we use contain no formatting rules, so it isn't needed.
- Vite `base` will be set to `/ai-test/` in M8 for GitHub Pages.
- Charts are lazy-loaded (`ResultsCharts.tsx` via `React.lazy`) so Recharts (~120 KB gzip) doesn't
  slow the first load. Chart colors live in `src/components/chartTheme.ts` (validated reference
  palette; legends are HTML with swatches, text never in series colors).
- The calculation runs 300 ms after typing stops (`useDebouncedValue`), so big portfolios never
  freeze the inputs. Component tests use `findBy…` to wait for results.
- A fractional share count on a whole-share-only holding is a **warning**, not an error: brokers can
  create fractions (dividend reinvestment, splits). New purchases still respect the whole-share rule.
- Validation issues have a severity: `error` blocks the calculation, `warning` does not.
