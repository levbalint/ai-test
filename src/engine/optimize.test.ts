import { describe, expect, it } from 'vitest';
import { bruteForce } from '../test/bruteForce';
import { randomTargets, seededRandom } from '../test/random';
import { totalCostMinor, type EngineInput, type EngineItem } from './model';
import { deviationScore, SCORE_EPSILON } from './objective';
import { isComplete, optimizeSteps } from './optimize';

type Random = ReturnType<typeof seededRandom>;

function randomItem(random: Random, target: number, fractional: boolean): EngineItem {
  const sharePrice = random.int(5000, 40000) / 100; // 50.00 – 400.00
  return {
    value: random.int(0, 30) * sharePrice,
    target: target / 100,
    sharePrice,
    stepsPerShare: fractional ? 10 : 1,
    eligible: target > 0,
  };
}

function randomInput(random: Random, { fractionalShare }: { fractionalShare: number }) {
  const count = random.int(1, fractionalShare > 0 ? 3 : 4);
  const targets = randomTargets(random, count);
  return {
    baseCurrency: 'USD',
    budgetMinor: random.int(0, fractionalShare > 0 ? 20_000 : 100_000),
    items: targets.map((t) => randomItem(random, t, random.next() < fractionalShare)),
  } satisfies EngineInput;
}

function expectSameAsBruteForce(input: EngineInput) {
  const steps = optimizeSteps(input);
  const reference = bruteForce(input);
  const score = deviationScore(input.items, steps);
  const cost = totalCostMinor(input, steps);

  // Hard rules first: never over budget, never negative, whole steps only, nothing more fits.
  expect(cost).toBeLessThanOrEqual(input.budgetMinor);
  expect(isComplete(input, steps)).toBe(true);
  expect(steps.every((s) => Number.isInteger(s) && s >= 0)).toBe(true);
  input.items.forEach((item, i) => {
    if (!item.eligible) expect(steps[i]).toBe(0);
  });

  // Then optimality: same score as the exhaustive search, and the same cash left over.
  expect(score).toBeLessThanOrEqual(reference.score + SCORE_EPSILON);
  if (Math.abs(score - reference.score) <= SCORE_EPSILON) {
    expect(cost).toBe(reference.costMinor);
  }
}

describe('optimizeSteps matches brute force', () => {
  it('on random whole-share portfolios', () => {
    const random = seededRandom(20261222);
    for (let run = 0; run < 300; run++) {
      const input = randomInput(random, { fractionalShare: 0 });
      try {
        expectSameAsBruteForce(input);
      } catch (error) {
        throw new Error(`Run ${run} failed for ${JSON.stringify(input)}`, { cause: error });
      }
    }
  });

  it('on random portfolios mixing whole and fractional shares', () => {
    const random = seededRandom(42);
    for (let run = 0; run < 150; run++) {
      const input = randomInput(random, { fractionalShare: 0.5 });
      try {
        expectSameAsBruteForce(input);
      } catch (error) {
        throw new Error(`Run ${run} failed for ${JSON.stringify(input)}`, { cause: error });
      }
    }
  });
});

describe('optimizeSteps', () => {
  const item = (overrides: Partial<EngineItem>): EngineItem => ({
    value: 0,
    target: 0.5,
    sharePrice: 100,
    stepsPerShare: 1,
    eligible: true,
    ...overrides,
  });

  it('buys nothing with a zero budget', () => {
    expect(optimizeSteps({ baseCurrency: 'USD', budgetMinor: 0, items: [item({})] })).toEqual([0]);
  });

  it('buys nothing when the budget is below one share', () => {
    const input: EngineInput = {
      baseCurrency: 'USD',
      budgetMinor: 9_999,
      items: [item({ target: 1 })],
    };
    expect(optimizeSteps(input)).toEqual([0]);
  });

  it('can spend the budget to the last cent', () => {
    const input: EngineInput = {
      baseCurrency: 'USD',
      budgetMinor: 30_000,
      items: [item({ target: 1, sharePrice: 100 })],
    };
    expect(optimizeSteps(input)).toEqual([3]);
  });

  it('handles many whole-share holdings without enumerating every combination', () => {
    const items = Array.from({ length: 12 }, (_, i) =>
      item({ value: 1000 + i * 100, target: 1 / 12, sharePrice: 37 + i }),
    );
    const input: EngineInput = { baseCurrency: 'USD', budgetMinor: 500_000, items };
    const start = performance.now();
    const steps = optimizeSteps(input);
    // Generous limit: this guards against runaway searches, not exact speed (CI machines vary).
    expect(performance.now() - start).toBeLessThan(5000);
    expect(totalCostMinor(input, steps)).toBeLessThanOrEqual(input.budgetMinor);
    // 5,000 over 12 ETFs: nearly all money should be invested.
    expect(input.budgetMinor - totalCostMinor(input, steps)).toBeLessThan(100 * 48);
  });
});
