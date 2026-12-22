import { formatMoney, fromMinorUnits, toMinorUnitsFloor } from '../domain/currency';
import { rateToBase } from '../domain/fx';
import { holdingValue } from '../domain/portfolio';
import type { Portfolio } from '../domain/types';
import {
  hasErrors,
  validateInvestment,
  validatePortfolio,
  type ValidationIssue,
} from '../domain/validation';
import { purchaseCostMinor, purchaseValue, stepsToShares, type EngineInput } from './model';
import { deviationScore } from './objective';
import { optimizeSteps } from './optimize';

export interface HoldingRecommendation {
  id: string;
  ticker: string;
  /** Shares to buy. */
  sharesToBuy: number;
  /** Cost in the base currency (rounded up to the minor unit). */
  costInBase: number;
  /** Cost in the trading currency, at the entered exchange rate. */
  costInTrading: number;
  valueBefore: number;
  valueAfter: number;
  /** Allocations in percent; `null` when the portfolio is worth nothing. */
  percentBefore: number | null;
  percentAfter: number | null;
  targetPercent: number;
  /** percentAfter − targetPercent, in percentage points. */
  deviationAfter: number | null;
}

export interface Recommendation {
  holdings: HoldingRecommendation[];
  budget: number;
  totalInvested: number;
  leftoverCash: number;
  valueBefore: number;
  valueAfter: number;
  /** Optimizer score Σ (w − t)² after buying, with weights as fractions. 0 means exactly on target. */
  deviationScore: number;
  /** Largest |percentAfter − targetPercent| over all holdings, in percentage points. */
  maxDeviationAfter: number;
  /** Plain-language explanations, e.g. why an ETF gets nothing. */
  notes: string[];
}

export type CalculationResult =
  | { ok: true; recommendation: Recommendation; warnings: ValidationIssue[] }
  | { ok: false; issues: ValidationIssue[] };

const percentOf = (value: number, total: number) => (total > 0 ? (value / total) * 100 : null);

/**
 * Calculates which ETFs to buy with `budget` (in the base currency). It invests until nothing
 * more fits, and splits the money so the portfolio ends up as close as possible to its targets.
 * Invalid input returns the validation issues instead. See docs/calculation-engine.md.
 */
export function calculatePurchases(portfolio: Portfolio, budget: number): CalculationResult {
  const issues = [...validatePortfolio(portfolio), ...validateInvestment(budget)];
  if (hasErrors(issues)) return { ok: false, issues };
  const warnings = issues;

  const { holdings, baseCurrency } = portfolio;
  const rates = holdings.map((h) => rateToBase(portfolio.rates, h.currency, baseCurrency) ?? NaN);

  const input: EngineInput = {
    baseCurrency,
    budgetMinor: toMinorUnitsFloor(budget, baseCurrency),
    items: holdings.map((h, i) => ({
      value: holdingValue(h) * rates[i]!,
      target: h.targetPercent / 100,
      sharePrice: h.price * rates[i]!,
      stepsPerShare: h.fractional ? 10 ** h.fractionalDecimals : 1,
      eligible: h.targetPercent > 0,
    })),
  };

  const steps = optimizeSteps(input);

  const before = input.items.map((item) => item.value);
  const after = input.items.map((item, i) => item.value + purchaseValue(item, steps[i]!));
  const valueBefore = before.reduce((s, v) => s + v, 0);
  const valueAfter = after.reduce((s, v) => s + v, 0);
  const costsMinor = input.items.map((item, i) => purchaseCostMinor(item, steps[i]!, baseCurrency));
  const investedMinor = costsMinor.reduce((s, c) => s + c, 0);

  const rows = holdings.map((h, i): HoldingRecommendation => {
    const percentAfter = percentOf(after[i]!, valueAfter);
    const costInBase = fromMinorUnits(costsMinor[i]!, baseCurrency);
    return {
      id: h.id,
      ticker: h.ticker.trim(),
      sharesToBuy: stepsToShares(input.items[i]!, steps[i]!),
      costInBase,
      costInTrading: stepsToShares(input.items[i]!, steps[i]!) * h.price,
      valueBefore: before[i]!,
      valueAfter: after[i]!,
      percentBefore: percentOf(before[i]!, valueBefore),
      percentAfter,
      targetPercent: h.targetPercent,
      deviationAfter: percentAfter === null ? null : percentAfter - h.targetPercent,
    };
  });

  const recommendation: Recommendation = {
    holdings: rows,
    budget: fromMinorUnits(input.budgetMinor, baseCurrency),
    totalInvested: fromMinorUnits(investedMinor, baseCurrency),
    leftoverCash: fromMinorUnits(input.budgetMinor - investedMinor, baseCurrency),
    valueBefore,
    valueAfter,
    deviationScore: deviationScore(input.items, steps),
    maxDeviationAfter: Math.max(0, ...rows.map((r) => Math.abs(r.deviationAfter ?? 0))),
    notes: buildNotes(portfolio, input, steps, rows),
  };

  return { ok: true, recommendation, warnings };
}

function buildNotes(
  portfolio: Portfolio,
  input: EngineInput,
  steps: readonly number[],
  rows: readonly HoldingRecommendation[],
): string[] {
  const base = portfolio.baseCurrency;
  if (input.budgetMinor === 0) return ['Enter an amount to invest to see recommendations.'];

  const notes: string[] = [];
  rows.forEach((row, i) => {
    const item = input.items[i]!;
    if (steps[i]! > 0 || !item.eligible) return;

    const oneStepCost = purchaseCostMinor(item, 1, base);
    const unit = item.stepsPerShare === 1 ? 'one share' : 'the smallest fraction';
    if (oneStepCost > input.budgetMinor) {
      notes.push(
        `The budget is less than ${unit} of ${row.ticker} (${formatMoney(
          fromMinorUnits(oneStepCost, base),
          base,
        )}), so nothing is bought.`,
      );
    } else if (row.percentBefore !== null && row.percentBefore > row.targetPercent) {
      notes.push(`${row.ticker} is already above its target, so no new money goes to it.`);
    } else {
      notes.push(
        `${row.ticker} gets nothing this time: the budget lands closer to the targets in the other ETFs.`,
      );
    }
  });
  return notes;
}
