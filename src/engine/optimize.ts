import { fromMinorUnits } from '../domain/currency';
import { bestRelaxation, idealSplit, type Relaxation } from './idealSplit';
import {
  purchaseCostMinor,
  purchaseValue,
  stepValue,
  totalCostMinor,
  type EngineInput,
} from './model';
import { deviationScore, isBetter, SCORE_EPSILON, type Candidate } from './objective';

/**
 * A holding is "coarse" when the budget buys at most this many steps of it. Rounding matters
 * there, so its step count is searched exactly. Finer holdings are filled from the ideal split.
 */
export const COARSE_STEP_LIMIT = 200;
/** Safety cap on search nodes; beyond it the best result found so far is used. */
export const MAX_SEARCH_NODES = 200_000;
/** Margin subtracted from lower bounds so floating-point error never prunes the optimum. */
const BOUND_SLACK = 1e-10;
/** Safety cap on improvement rounds in the local search. */
const MAX_ROUNDS = 1_000;
/** Safety cap on bulk rounds when completing a purchase. */
const MAX_BULK_ROUNDS = 20;

const NO_CANDIDATE: Candidate = { steps: [], costMinor: 0, score: Number.POSITIVE_INFINITY };

function evaluate(input: EngineInput, steps: number[]): Candidate {
  return {
    steps,
    costMinor: totalCostMinor(input, steps),
    score: deviationScore(input.items, steps),
  };
}

/** Largest step count of item `i` that fits `budgetMinor` on its own. */
function maxAffordableSteps(input: EngineInput, i: number, budgetMinor: number): number {
  const item = input.items[i]!;
  if (budgetMinor <= 0) return 0;
  const budget = fromMinorUnits(budgetMinor, input.baseCurrency);
  let steps = Math.floor(budget / stepValue(item)) + 1;
  while (steps > 0 && purchaseCostMinor(item, steps, input.baseCurrency) > budgetMinor) {
    steps--;
  }
  return steps;
}

/** Extra cost of buying one more step of item `i`. */
function nextStepCost(input: EngineInput, steps: readonly number[], i: number): number {
  const item = input.items[i]!;
  const n = steps[i]!;
  return (
    purchaseCostMinor(item, n + 1, input.baseCurrency) -
    purchaseCostMinor(item, n, input.baseCurrency)
  );
}

/** True when no eligible holding can take one more step within the budget. */
export function isComplete(input: EngineInput, steps: readonly number[]): boolean {
  const leftover = input.budgetMinor - totalCostMinor(input, steps);
  return input.items.every((item, i) => !item.eligible || nextStepCost(input, steps, i) > leftover);
}

/**
 * Spends what is left until nothing more fits.
 *
 * First in bulk: split the leftover with the ideal split and round down. A holding whose share
 * is too small for even one step is dropped from the split, so the money goes to the others
 * instead of being spent one tiny step at a time. Then one step at a time, always the step
 * that keeps the portfolio closest to the targets. The result is always complete.
 */
function completePurchase(input: EngineInput, steps: number[]): Candidate {
  const { items } = input;
  let bulk = [...steps];
  const active = items.map((item) => item.eligible);
  for (let round = 0; round < MAX_BULK_ROUNDS + 2 * items.length; round++) {
    const leftoverMinor = input.budgetMinor - totalCostMinor(input, bulk);
    items.forEach((_, i) => {
      if (active[i] && nextStepCost(input, bulk, i) > leftoverMinor) active[i] = false;
    });
    if (!active.some(Boolean)) break;

    const amounts = idealSplit(
      items.map((item, i) => item.value + purchaseValue(item, bulk[i]!)),
      items.map((item) => item.target),
      active,
      fromMinorUnits(leftoverMinor, input.baseCurrency),
    );
    const added = bulk.map((s, i) => s + Math.floor(amounts[i]! / stepValue(items[i]!) + 1e-9));
    const trimmed = trimToBudget(input, added, bulk);
    if (trimmed.every((s, i) => s === bulk[i])) {
      // Nothing bought this round: drop the active holding with the largest step and retry.
      let coarsest = -1;
      active.forEach((on, i) => {
        if (on && (coarsest < 0 || stepValue(items[i]!) > stepValue(items[coarsest]!))) {
          coarsest = i;
        }
      });
      active[coarsest] = false;
      continue;
    }
    bulk = trimmed;
  }

  let current = evaluate(input, bulk);
  for (;;) {
    let best: Candidate | null = null;
    for (let i = 0; i < input.items.length; i++) {
      if (!input.items[i]!.eligible) continue;
      const next = [...current.steps];
      next[i]!++;
      const candidate = evaluate(input, next);
      if (candidate.costMinor > input.budgetMinor) continue;
      if (best === null || isBetter(candidate, best)) best = candidate;
    }
    if (best === null) return current;
    current = best;
  }
}

/**
 * Removes steps (most expensive step first) until the purchase fits the budget, never going
 * below `minimum`, so purchases decided earlier stay as they are.
 */
function trimToBudget(
  input: EngineInput,
  steps: readonly number[],
  minimum: readonly number[],
): number[] {
  const result = [...steps];
  while (totalCostMinor(input, result) > input.budgetMinor) {
    let pick = -1;
    for (let i = 0; i < result.length; i++) {
      if (result[i]! <= minimum[i]!) continue;
      if (pick < 0 || stepValue(input.items[i]!) > stepValue(input.items[pick]!)) pick = i;
    }
    if (pick < 0) break;
    result[pick]!--;
  }
  return result;
}

/**
 * Local search among complete purchases: give back one step of a coarse holding (optionally
 * buying one step of another holding instead), complete the purchase again, and keep the
 * change if it is better. Fine steps are too small for such moves to matter.
 */
function improve(input: EngineInput, start: Candidate, coarse: readonly boolean[]): Candidate {
  const { items } = input;
  let current = start;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    let best: Candidate | null = null;
    const consider = (steps: number[]) => {
      if (totalCostMinor(input, steps) > input.budgetMinor) return;
      const candidate = completePurchase(input, steps);
      if (isBetter(candidate, best ?? current)) best = candidate;
    };

    for (let i = 0; i < items.length; i++) {
      if (!coarse[i] || current.steps[i]! === 0) continue;
      const without = [...current.steps];
      without[i]!--;
      consider(without);
      for (let j = 0; j < items.length; j++) {
        if (j === i || !items[j]!.eligible) continue;
        const moved = [...without];
        moved[j]!++;
        consider(moved);
      }
    }

    if (best === null) break;
    current = best;
  }
  return current;
}

/**
 * Smallest amount (minor units) that a complete purchase can leave unspent is 0, and the
 * largest is just under the cheapest single step. Slack covers rounding of costs.
 */
function maxCompleteLeftover(input: EngineInput): number {
  let cheapest = Number.POSITIVE_INFINITY;
  input.items.forEach((item) => {
    if (item.eligible) {
      cheapest = Math.min(cheapest, purchaseCostMinor(item, 1, input.baseCurrency));
    }
  });
  return Number.isFinite(cheapest) ? cheapest + input.items.length + 1 : 0;
}

/**
 * Continuous relaxation for a branch: holdings in `open` may take any amount, the others keep
 * their purchases in `fixed`, and total spending is what a complete purchase could spend.
 */
function relax(
  input: EngineInput,
  fixed: readonly number[],
  open: readonly boolean[],
  remainingMinor: number,
  leftoverMinor: number,
): Relaxation {
  const { items, baseCurrency } = input;
  return bestRelaxation(
    items.map((item, i) => item.value + purchaseValue(item, fixed[i]!)),
    items.map((item) => item.target),
    items.map((item, i) => item.eligible && open[i]!),
    fromMinorUnits(Math.max(0, remainingMinor - leftoverMinor), baseCurrency),
    fromMinorUnits(Math.max(0, remainingMinor), baseCurrency),
  );
}

/**
 * Spends the money left after the purchases in `fixed`: ideal split over fine holdings,
 * rounded down to each holding's step, then completed one step at a time.
 */
function fillFine(
  input: EngineInput,
  fixed: number[],
  fine: readonly boolean[],
  leftoverMinor: number,
): Candidate {
  const remaining = input.budgetMinor - totalCostMinor(input, fixed);
  const { amounts } = relax(input, fixed, fine, remaining, leftoverMinor);
  const steps = fixed.map((s, i) =>
    fine[i] ? s + Math.floor(amounts[i]! / stepValue(input.items[i]!) + 1e-9) : s,
  );
  return completePurchase(input, trimToBudget(input, steps, fixed));
}

/** Step counts from 0 to `max`, nearest to `ideal` first, so good results are found early. */
function nearestFirst(ideal: number, max: number): number[] {
  const start = Math.min(max, Math.max(0, Math.round(ideal)));
  const order = [start];
  for (let d = 1; order.length < max + 1; d++) {
    if (start + d <= max) order.push(start + d);
    if (start - d >= 0) order.push(start - d);
  }
  return order;
}

/**
 * Finds the number of steps to buy for each item.
 *
 * Rules: never exceed the budget, and buy until not even one more step of any eligible holding
 * fits ("complete"). Among complete purchases, pick the one closest to the targets; on a tie,
 * the one that leaves less cash.
 *
 * Method: branch and bound over the coarse holdings (few affordable steps). Their step counts
 * are fixed one by one, and a branch is skipped when its continuous lower bound cannot beat
 * the best result so far. At each leaf the rest is spent on fine holdings and completed.
 * A local search polishes the result. Every candidate is valid, even if the node cap is hit.
 */
export function optimizeSteps(input: EngineInput): number[] {
  const { items, budgetMinor } = input;
  const zero = items.map(() => 0);
  if (budgetMinor <= 0 || !items.some((item) => item.eligible)) return zero;

  const max = items.map((item, i) =>
    item.eligible ? maxAffordableSteps(input, i, budgetMinor) : 0,
  );
  const coarse = items.map((item, i) => item.eligible && max[i]! <= COARSE_STEP_LIMIT);
  const fine = items.map((item, i) => item.eligible && !coarse[i]);
  // Decide the most expensive steps first: they shape the result most.
  const order = items
    .map((_, i) => i)
    .filter((i) => coarse[i])
    .sort((a, b) => stepValue(items[b]!) - stepValue(items[a]!) || a - b);
  const leftover = maxCompleteLeftover(input);

  const steps = [...zero];
  let best = NO_CANDIDATE;
  let nodes = 0;

  const search = (depth: number, spentMinor: number) => {
    if (++nodes > MAX_SEARCH_NODES) return;
    if (depth === order.length) {
      const candidate = fillFine(input, [...steps], fine, leftover);
      if (isComplete(input, candidate.steps) && isBetter(candidate, best)) best = candidate;
      return;
    }

    const i = order[depth]!;
    const open = items.map((_, k) => fine[k]! || order.indexOf(k) >= depth);
    const { amounts } = relax(input, steps, open, budgetMinor - spentMinor, leftover);
    const ideal = amounts[i]! / stepValue(items[i]!);
    const limit = maxAffordableSteps(input, i, budgetMinor - spentMinor);
    const childOpen = items.map((_, k) => fine[k]! || order.indexOf(k) > depth);

    for (const n of nearestFirst(ideal, limit)) {
      steps[i] = n;
      const cost = purchaseCostMinor(items[i]!, n, input.baseCurrency);
      // Lowest score any complete purchase in this branch could reach. If even that cannot
      // beat the best result so far, skip the branch. BOUND_SLACK absorbs rounding error.
      const bound = relax(input, steps, childOpen, budgetMinor - spentMinor - cost, leftover).score;
      if (bound - BOUND_SLACK <= best.score + SCORE_EPSILON) {
        search(depth + 1, spentMinor + cost);
      }
      if (nodes > MAX_SEARCH_NODES) break;
    }
    steps[i] = 0;
  };

  search(0, 0);
  if (best === NO_CANDIDATE) best = completePurchase(input, zero);
  return improve(input, best, coarse).steps;
}
