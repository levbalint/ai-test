/**
 * Continuous optimum, ignoring share sizes ("water-filling").
 *
 * Splits `budget` into amounts a_i ≥ 0 over eligible holdings to minimize Σ (w_i − t_i)²,
 * where w_i = (v_i + a_i) / T and T = Σ v + budget. At the optimum every holding that receives
 * money ends with the same gap λ = w_i − t_i, and holdings whose current gap is already above λ
 * (overweight) receive nothing. Solve for λ by adding holdings in order of current gap until
 * the next one would not receive money.
 *
 * Returns amounts in the same order as the inputs. They add up to `budget` when at least one
 * holding is eligible; otherwise all are 0.
 */
export function idealSplit(
  values: readonly number[],
  targets: readonly number[],
  eligible: readonly boolean[],
  budget: number,
): number[] {
  const amounts: number[] = values.map(() => 0);
  if (!(budget > 0)) return amounts;

  const total = values.reduce((sum, v) => sum + v, 0) + budget;
  const gap = (i: number) => values[i]! / total - targets[i]!;
  const order = values
    .map((_, i) => i)
    .filter((i) => eligible[i])
    .sort((a, b) => gap(a) - gap(b) || a - b);
  if (order.length === 0) return amounts;

  // With the k most underweight holdings active: Σ (λ − gap_i) · T = budget.
  let gapSum = 0;
  let lambda = 0;
  let active = 0;
  for (let k = 0; k < order.length; k++) {
    gapSum += gap(order[k]!);
    active = k + 1;
    lambda = (budget / total + gapSum) / active;
    const next = order[k + 1];
    if (next === undefined || lambda <= gap(next)) break;
  }

  for (let k = 0; k < active; k++) {
    const i = order[k]!;
    amounts[i] = Math.max(0, (lambda - gap(i)) * total);
  }
  return amounts;
}

export interface Relaxation {
  /** Amount per holding, in the same order as the inputs. */
  amounts: number[];
  /** Score Σ (w − t)² after adding the amounts. */
  score: number;
}

const GOLDEN = (Math.sqrt(5) - 1) / 2;
const SEARCH_ITERATIONS = 100;

function scoreAfter(
  values: readonly number[],
  amounts: readonly number[],
  targets: readonly number[],
) {
  const after = values.map((v, i) => v + amounts[i]!);
  const total = after.reduce((sum, v) => sum + v, 0);
  return after.reduce((sum, v, i) => {
    const gap = (total > 0 ? v / total : 0) - targets[i]!;
    return sum + gap * gap;
  }, 0);
}

/**
 * Best continuous result when spending between `minSpend` and `maxSpend` on eligible holdings.
 *
 * Spending more is always best when all holdings are eligible, but not when the only eligible
 * ones are overweight. With y = 1 / (total value after buying), the problem is a convex
 * quadratic in (weights, y), so the best score as a function of y is convex and a
 * golden-section search over y finds the right amount to spend. The optimizer uses this score
 * as a lower bound, so it must never overestimate the true optimum.
 */
export function bestRelaxation(
  values: readonly number[],
  targets: readonly number[],
  eligible: readonly boolean[],
  minSpend: number,
  maxSpend: number,
): Relaxation {
  const at = (spend: number): Relaxation => {
    const amounts = idealSplit(values, targets, eligible, spend);
    return { amounts, score: scoreAfter(values, amounts, targets) };
  };

  const lowest = Math.max(0, Math.min(minSpend, maxSpend));
  const least = at(lowest);
  if (!(maxSpend > lowest) || !eligible.some(Boolean)) return least;
  const most = at(maxSpend);
  const better = (a: Relaxation, b: Relaxation) => (a.score <= b.score ? a : b);

  const current = values.reduce((sum, v) => sum + v, 0);
  // Nothing owned yet: weights do not depend on how much is spent, only on the split.
  if (!(current > 0)) return better(most, least);

  // Golden-section search over y = 1 / total, between the most and the least spending.
  const spendFor = (y: number) => Math.min(maxSpend, Math.max(lowest, 1 / y - current));
  let low = 1 / (current + maxSpend);
  let high = 1 / (current + lowest);
  let a = high - GOLDEN * (high - low);
  let b = low + GOLDEN * (high - low);
  let fa = at(spendFor(a));
  let fb = at(spendFor(b));
  for (let k = 0; k < SEARCH_ITERATIONS && high - low > 1e-15 * high; k++) {
    if (fa.score <= fb.score) {
      high = b;
      b = a;
      fb = fa;
      a = high - GOLDEN * (high - low);
      fa = at(spendFor(a));
    } else {
      low = a;
      a = b;
      fa = fb;
      b = low + GOLDEN * (high - low);
      fb = at(spendFor(b));
    }
  }
  return better(better(most, least), better(fa, fb));
}
