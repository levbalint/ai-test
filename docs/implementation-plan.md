# ETF Portfolio Calculator: Implementation Plan

## Status

All milestones M0–M8 are done (2026-12-22). The app is live at
https://levbalint.github.io/ai-test/. Decisions made along the way:

- **Invest all you can** (M3): a recommendation must be complete before it is optimized; see
  [calculation-engine.md](calculation-engine.md).
- **One card per ETF** on every screen size, instead of a table that becomes cards on phones (M5).
- **Charts are loaded separately**, so the first page load stays small (M6).
- **M8 was done before M7**, so the app was online before the final test pass.
- `eslint-config-prettier` was left out: the machine's package security check blocked it (M1).

## Context

[requirements.md](requirements.md) specifies a client-side React/TypeScript app. It tells you how to split a new deposit across your ETFs so that, after the purchases, the portfolio matches your target allocation (for example 40/40/20) as closely as possible. It never sells, never goes over budget, and respects whole-share and fractional-share limits and currency conversion. Section 14 asks for this plan before any code is written.

**Current state:** `D:\claude\ai-test` has `hello.js`, an untracked `requirements.md`, and git on `main` tracking the private repo `levbalint/ai-test`. Tools available: Node 26.15, npm 11.21, git 2.56 and gh 2.108, all signed in.

**Decisions so far:**

- **Hosting:** make the repo public and deploy free on GitHub Pages.
- **Terminal commands:** I run tests, lint, type checks, builds and the dev server freely. I ask before installing packages, deleting files, committing or pushing.
- **Allocation goal:** you want the exact target (for example 40/40/20) after buying. When that's possible, the engine hits it. When it isn't (whole shares, or an ETF already overweight), it picks the purchase with the smallest **sum of squared gaps**. That measure makes one big miss count more than several small ones. Leftover cash is the tie-breaker: the less, the better.

Your example works out exactly. The portfolio is 2,000,000 HUF and you add 200,000, so the new total is 2,200,000. To reach 880k/880k/440k it needs +100k VUAA, +30k NESG and +70k IDTP. NESG is whole shares only, so it gets the closest whole number of shares, and the fractional ETFs absorb the small remainder.

## Analysis: gaps and defaults I'll assume (tell me if any are wrong)

1. **Leftover cash isn't part of the allocation.** Allocation percentages cover ETF holdings only.
   _Update (M3, 2026-12-22): the engine must also **invest all it can**. A purchase is valid only if no further step fits, because otherwise the best score can mean leaving money unspent (75,000 HUF in the example). See [calculation-engine.md](calculation-engine.md)._
2. **No fees or exchange spreads.** Conversion uses your entered rate, and fees stay out of scope, as Section 12 says.
3. **The investment amount is entered in the base currency.** Rates are shown as `1 USD = [ ] HUF` (1 trading currency = X base currency). If you change the base currency, rates are recalculated through cross rates, so you don't have to re-enter them.
4. **Fractional precision is a number of decimals from 0 to 6**, for example 3 means steps of 0.001 shares. Whole-share ETFs use a step of 1. Existing holdings can be fractional even if new buys must be whole shares, because brokers sometimes allow that.
5. **Targets must add up to 100%**, within 0.01 points. A 0% target is allowed and means "don't buy". Duplicate tickers are an error.
6. **Holdings are entered as shares × price**, as in §5.1, and the app calculates the value. The §4 example gives values in HUF, so a user would enter shares and price instead.
7. **No ETF list or price lookup.** Prices are typed in by hand, per Section 12.
8. **A short "not financial advice" note goes in the footer**, since §12 calls this a math tool, not advice.
9. **Docs:** `requirements.md` moves to `docs/requirements.md`, as §11 says, and `hello.js` is deleted.

**Technical risks:**

- **Exact optimum with whole shares.** Finding the true best mix of whole shares is a hard search in general, which is why a simple proportional split isn't enough (§5.4). I'll limit the search and check it against a brute-force solver in the tests.
- **Floating-point rounding could push a result over budget.** I'll round costs up to the currency's smallest unit, so the budget check stays safe.
- **Charts library size.** Recharts adds about 100 KB, which is acceptable here.
- **Browser download.** Playwright needs one browser download. I'll install Chromium only.

## Architecture

The app is a single Vite + React + TypeScript app (strict mode) with no backend. Business logic is plain TypeScript in its own folders with no React imports.

```
src/
  domain/      types.ts, currency.ts (currencies, minor units, formatting),
               fx.ts (conversion, cross rates), portfolio.ts (values, allocations),
               validation.ts (returns a list of errors, never throws)
  engine/      objective.ts (sum of squared gaps), idealSplit.ts (no-rounding ideal split),
               optimize.ts (whole-share search + fractional fill), index.ts
  storage/     storage.ts (versioned format v1, migrations, safe loading with no extra library)
  state/       portfolioReducer.ts + usePortfolio.ts (useReducer, autosave with debounce)
  components/  OverviewCards, HoldingsTable, HoldingForm, CurrencySettings,
               InvestmentInput, RecommendationsTable, AllocationCharts, EmptyState
  App.tsx
e2e/           Playwright specs
docs/          requirements.md, calculation-engine.md
```

- State lives in `useReducer` plus Context, with no Redux or Zustand. Storage loading is validated by hand, without zod, to keep dependencies down.
- Tailwind v4 is set up with `@tailwindcss/vite`, and numbers are formatted with `Intl.NumberFormat` in English.
- The engine is one pure function: `optimize(portfolio, rates, budget) → Result` returns either a recommendation or validation errors.

## Optimization algorithm

**Goal:** minimize `D = Σ (w_i − t_i)²`, where `w_i` is ETF i's share of total ETF value after buying and `t_i` is its target. Ties go to less leftover cash, then to a fixed order so results are repeatable. The rules: buys of 0 or more, cost within budget, and each buy a whole number of steps (1 share, or 10^-p shares).

1. **Ideal split.** Ignoring rounding, aim for a final total of `T = current + budget`. Each ETF wants `max(0, t_i·T − v_i)`. If an ETF is already overweight it's left out, the other targets are rescaled, and this repeats until the wanted amounts fit the budget exactly. This handles overweight ETFs and gives a starting point.
2. **Whole-share search.** For each whole-share ETF, try share counts from floor(ideal) − 1 to ceil(ideal) + 1, never below 0. Check every affordable combination.
3. **Fractional fill.** For each combination, split the remaining budget across the fractional ETFs using step 1, rounded down to each ETF's precision. Then greedily add the one step (whole or fractional) that improves D the most, while it's affordable. Score the result and keep the best.
4. **Many whole-share ETFs.** If there are more than 8, the combinations get too many (over 6,500), so it falls back to steps 1, 3 and pairwise swaps instead.
5. **Edge cases.** A budget of 0, no affordable share, an empty or zero-value portfolio, or a single ETF all return a valid result, with notes such as "budget is below one NESG share".

**Precision:** amounts are compared as whole numbers of the base currency's smallest unit (USD/EUR/GBP: 2 decimals, HUF: 2), and shares as whole numbers of steps. A cost is `ceil(round6(steps × step × price × rate) in minor units)`, so the budget check is never undercut by floating-point error. Percentages and D use ordinary numbers because they're only for comparison. No decimal library at first. I'll add one only if tests show a need, and I'll explain why first.

**Tests:** all the scenarios in §9.1, plus the §4 example. On top of that, a seeded random test compares the engine to a **brute-force solver**: hundreds of small portfolios with 2–4 ETFs, whole shares and small budgets. It also checks the rules on every result: within budget, no negatives, valid steps.

## UI structure (one-page dashboard, responsive)

1. **Header:** app name and base currency selector.
2. **Overview cards:** total value, number of holdings, target sum (with ✓ or ✗), largest gap.
3. **Holdings table:** ticker, name, shares, price, currency, target %, fractional toggle and decimals, calculated value, current %. It has add, edit and remove, with errors shown inline. On mobile it becomes stacked cards.
4. **Exchange rates:** one `1 XXX = [ ] BASE` row for each currency the holdings use.
5. **New investment:** amount input. Results update instantly; there's no Calculate button.
6. **Recommended purchases:** a table of shares to buy, cost in trading and base currency, and percentages before, target and after. Plus cards for total invested, leftover cash and value after.
7. **Charts:** a grouped bar chart of current, target and after percentages per ETF, and a gap chart.
8. **Footer:** reset with confirmation, plus the disclaimer.
9. **Empty state** with an "Add your first ETF" button, and an optional "Load example" button that loads the §4 portfolio.

## Milestones (each one ends with tests, lint and type checks passing, then I propose a commit for your approval)

| #   | Milestone                                                                                                                                                                                                      | How we verify it                                                                    |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| M0  | **First step:** save this plan as `docs/implementation-plan.md` in the project. Then housekeeping: move requirements to `docs/`, delete `hello.js`, add `.gitignore`, make the repo public                     | The plan file is in `docs/`, `git status` is clean, and `gh repo view` shows PUBLIC |
| M1  | Scaffold: Vite React TS (strict), Tailwind, ESLint, Prettier, Vitest + RTL, Playwright (Chromium), npm scripts (`dev`, `build`, `test`, `test:e2e`, `lint`, `typecheck`, `format`), first CLAUDE.md and README | Placeholder page shows, and all scripts pass, including one sample e2e test         |
| M2  | Domain: types, currencies, exchange rates and cross rates, value and allocation math, validation                                                                                                               | Unit tests                                                                          |
| M3  | Engine: ideal split, search, fill, brute-force tests, §4 example; `docs/calculation-engine.md`                                                                                                                 | Unit and random-comparison tests                                                    |
| M4  | State and storage: reducer, autosave, versioned format, migration, handling of bad data, reset                                                                                                                 | Unit tests                                                                          |
| M5  | Input UI: holdings, currencies and rates, investment amount, validation messages, empty state                                                                                                                  | Component tests and manual check in the browser                                     |
| M6  | Results UI: recommendations, summary cards, charts                                                                                                                                                             | Component tests and manual check                                                    |
| M7  | E2E journeys from §9.3, responsive and accessibility pass (keyboard, contrast)                                                                                                                                 | Playwright tests, phone-size check                                                  |
| M8  | Deploy: GitHub Actions Pages workflow, `base: '/ai-test/'`, README deploy section, final doc sync                                                                                                              | Live URL works, and the §13 checklist is reviewed                                   |

## Verification (end-to-end)

- `npm run typecheck && npm run lint && npm test && npm run test:e2e && npm run build` all pass.
- Manual check: load the §4 example, enter 200,000 HUF and check the final percentages are about 40/40/20, NESG buys whole shares and the budget isn't exceeded. Reload the page and confirm the data comes back.
- After M8: open `https://levbalint.github.io/ai-test/` on desktop and on a phone.
