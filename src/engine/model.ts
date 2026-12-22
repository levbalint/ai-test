import { toMinorUnitsCeil, type CurrencyCode } from '../domain/currency';

/**
 * One holding as the optimizer sees it. All money is in the base currency.
 * Purchases are counted in integer "steps": one step is 1 share for whole-share ETFs
 * and 10^-decimals shares for fractional ETFs.
 */
export interface EngineItem {
  /** Current value of the holding. */
  value: number;
  /** Target weight as a fraction (0–1). */
  target: number;
  /** Price of one share. */
  sharePrice: number;
  /** Steps per share: 1 for whole shares, 10^decimals for fractions. */
  stepsPerShare: number;
  /** Whether new money may go here (target above 0%). */
  eligible: boolean;
}

export interface EngineInput {
  items: EngineItem[];
  /** Budget in whole minor units of the base currency (rounded down). */
  budgetMinor: number;
  baseCurrency: CurrencyCode;
}

/** Number of shares in `steps` steps. Dividing by a power of ten keeps e.g. 3 / 10 exact. */
export function stepsToShares(item: EngineItem, steps: number): number {
  return steps / item.stepsPerShare;
}

/** Market value of one step. */
export function stepValue(item: EngineItem): number {
  return item.sharePrice / item.stepsPerShare;
}

/** Market value of `steps` steps of an item. */
export function purchaseValue(item: EngineItem, steps: number): number {
  return stepsToShares(item, steps) * item.sharePrice;
}

/** Cost of `steps` steps in minor units, rounded up so the budget is never understated. */
export function purchaseCostMinor(item: EngineItem, steps: number, base: CurrencyCode): number {
  if (steps === 0) return 0;
  return toMinorUnitsCeil(purchaseValue(item, steps), base);
}

export function totalCostMinor(input: EngineInput, steps: readonly number[]): number {
  let total = 0;
  for (let i = 0; i < input.items.length; i++) {
    total += purchaseCostMinor(input.items[i]!, steps[i]!, input.baseCurrency);
  }
  return total;
}
