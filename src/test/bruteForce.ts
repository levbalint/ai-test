import { purchaseCostMinor, totalCostMinor, type EngineInput } from '../engine/model';
import { deviationScore, isBetter, type Candidate } from '../engine/objective';
import { isComplete } from '../engine/optimize';

/**
 * Reference solver for tests: tries every affordable, complete purchase (nothing more fits)
 * and returns the best one by the same rules as the engine. Only usable for tiny inputs.
 */
export function bruteForce(input: EngineInput, maxEvaluations = 2_000_000): Candidate {
  const { items, budgetMinor, baseCurrency } = input;
  const max = items.map((item) => {
    if (!item.eligible) return 0;
    let n = 0;
    while (purchaseCostMinor(item, n + 1, baseCurrency) <= budgetMinor) n++;
    return n;
  });
  const total = max.reduce((p, m) => p * (m + 1), 1);
  if (total > maxEvaluations) throw new Error(`Brute force too large: ${total} combinations`);

  const steps = items.map(() => 0);
  let best: Candidate = { steps: [], costMinor: 0, score: Number.POSITIVE_INFINITY };

  const visit = (i: number) => {
    if (i === items.length) {
      const costMinor = totalCostMinor(input, steps);
      if (costMinor > budgetMinor || !isComplete(input, steps)) return;
      const candidate = { steps: [...steps], costMinor, score: deviationScore(items, steps) };
      if (isBetter(candidate, best)) best = candidate;
      return;
    }
    for (let n = 0; n <= max[i]!; n++) {
      steps[i] = n;
      visit(i + 1);
    }
    steps[i] = 0;
  };
  visit(0);
  return best;
}
