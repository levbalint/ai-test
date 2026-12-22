# Calculation engine

How the ETF Portfolio Calculator decides what to buy. The code is in [src/engine/](../src/engine/).
It has no UI dependencies and is covered by automated tests.

## What it answers

> Given my holdings, my target allocation and the money I am adding, how many shares of each
> ETF should I buy?

Entry point: `calculatePurchases(portfolio, budget)` in [src/engine/index.ts](../src/engine/index.ts).
It validates the input first. Invalid input returns the list of problems instead of a result.

## Rules

Every recommendation follows these rules:

1. **Within budget.** Total cost never exceeds the amount to invest.
2. **Buy only.** Nothing is sold, and no quantity is negative.
3. **Trading steps.** Whole-share ETFs are bought in whole shares. Fractional ETFs are bought in
   steps of 10^-d shares, where d is the ETF's precision (0–6 decimals).
4. **0% target means "don't buy".** Such ETFs still count towards the portfolio value.
5. **Invest all you can.** The purchase is _complete_: after it, not even one more step of any
   ETF with a target above 0% fits into the leftover cash.

## Objective

Among all purchases that follow the rules, the engine picks the one with the lowest
**deviation score**:

```
D = Σ (wᵢ − tᵢ)²
```

- `wᵢ` is ETF i's share of the total ETF value after buying (a fraction from 0 to 1).
- `tᵢ` is its target (also a fraction).
- `D = 0` means exactly on target.

Squaring the gaps makes one big miss count more than several small ones. For example, with
targets 40/40/20, ending at 42/39/19 (score 6, in squared points) beats 40/37/23 (score 18).

**Tie-break:** if two purchases score the same (within 10⁻¹²), the one that leaves less cash
wins. If that is also equal, the first one found wins, so results are repeatable.

### Why "invest all you can" is a rule and not just a tie-break

Without it, the lowest score can mean _not investing_. In the requirements example, NESG starts
overweight (42.5%). Investing only 125,000 of the 200,000 HUF, all in VUAA and IDTP, makes NESG
exactly 40% of 2,125,000 HUF, a perfect score, but it leaves 75,000 HUF unspent. The user wants
the whole deposit invested, so a purchase must be complete first and as close to target as
possible second. (Decision made on 2026-12-22.)

A consequence: if the only ETFs that still fit the budget are already above target, the money
goes into them anyway. Future deposits correct this.

## Algorithm

### 1. Ideal split (continuous)

Ignoring share sizes, the best split of an amount `B` has a closed form ("water-filling").
After buying, every ETF that receives money ends up with the **same gap** λ = wᵢ − tᵢ. ETFs
whose current gap is already above λ (the most overweight ones) receive nothing. λ is found by
adding ETFs in order of current gap until the next one would receive nothing.
See `idealSplit` in [idealSplit.ts](../src/engine/idealSplit.ts).

`bestRelaxation` extends this to a spending _range_ [B_min, B_max]. With y = 1 / (total value
after buying), the problem is a convex quadratic in the weights and y, so the best score as a
function of y is convex, and a golden-section search finds it.

### 2. Coarse and fine ETFs

An ETF is **coarse** when the budget buys at most 200 of its steps. Rounding matters a lot
there, for example 3 or 4 shares of NESG. Otherwise it is **fine**, for example 0.001-share steps,
where rounding changes the result by a negligible amount.

### 3. Branch and bound over coarse ETFs

The engine fixes the step count of each coarse ETF in turn, largest step first, trying counts
nearest to the ideal amount first. For each partial choice it computes a **lower bound**: the
best score that any complete purchase in that branch could reach, using the continuous
relaxation where:

- the coarse ETFs already decided keep their counts,
- the undecided and fine ETFs may take any amount,
- total spending lies between the remaining budget minus the cheapest single step, and the
  remaining budget, because a complete purchase never leaves more than one cheapest step unspent.

If the bound cannot beat the best result found so far, the whole branch is skipped. The bound is
never too high, so the optimum is never skipped. A margin of 10⁻¹⁰ absorbs floating-point error.

### 4. Filling with fine ETFs

When all coarse ETFs are decided, the remaining money is split over the fine ETFs with the
ideal split and rounded down to their steps. The purchase is then _completed_:

1. **In bulk:** split the leftover again and round down. An ETF whose share is too small for one
   step drops out of the split, so the money goes to the others.
2. **One step at a time:** buy the single step that keeps the score lowest, until nothing fits.

### 5. Polishing

A local search tries giving back one step of a coarse ETF, optionally buying a step of another
ETF instead, and completing again. It keeps any change that improves the result.

## Money and precision

- **Exchange rates:** entered manually as "1 X = r base currency". Costs are converted at that
  rate, with no fees or spreads.
- **Integer money:** budgets and costs are compared as whole minor units (cents, fillér). Each
  currency has 2 minor digits. HUF is displayed without decimals.
- **Rounding direction:** the budget is rounded **down** and each ETF's total cost is rounded
  **up** to the minor unit, so the budget can never be exceeded through rounding.
- **Floating-point noise:** before rounding, values are cut to 6 decimals of the minor unit, so
  `0.1 × 3` counts as exactly 30 cents and not 31.
- **Integer steps:** purchases are counted as integer steps and converted to shares by dividing by
  10^d, which keeps share counts like 0.3 exact.
- **Scores:** weights and scores use ordinary floating-point numbers. They are only compared,
  never charged.

## Assumptions

- The investment amount is in the base currency.
- Allocation percentages cover ETF holdings only. Leftover cash is reported separately.
- Prices and rates are what the user entered. The engine does not fetch market data.
- Existing holdings may be fractional even for whole-share ETFs (from dividend reinvestment or
  splits). Validation shows a warning, but new purchases still follow the whole-share rule.

## Limitations

- **Search cap:** the branch and bound stops after 200,000 nodes. In that case the best result
  found so far is returned. It is still valid, but may not be optimal. Typical portfolios (a
  few ETFs, a few whole-share ones) stay far below the cap.
- **Fine ETFs** are filled by rounding the ideal split rather than searched exactly. Their steps
  are at most 0.5% of the budget, so the effect on the score is negligible.
- **Out of scope:** fees, taxes and minimum order sizes.

## How it is tested

- **Brute force comparison**
  ([optimize.test.ts](../src/engine/optimize.test.ts)): hundreds of random small portfolios
  (whole shares, and whole mixed with 0.1-share steps). The engine must find exactly the same
  score and leftover cash as a solver that tries every complete purchase
  ([bruteForce.ts](../src/test/bruteForce.ts)).
- **Scenarios** ([index.test.ts](../src/engine/index.test.ts)): every case from §9.1 of the
  requirements, including the requirements example in one currency and in three, zero and
  tiny budgets, overweight ETFs, rounding traps and 0% targets.
- **Rule checks on random portfolios** with up to 6 ETFs, 4 currencies and 0–6 decimals: the
  budget is respected, there are no negative or partial steps, and 0% targets are never bought.
