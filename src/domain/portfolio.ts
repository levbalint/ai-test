import { convertToBase } from './fx';
import type { Holding, Portfolio } from './types';

/** Smallest quantity of shares that can be bought: 1 for whole shares, 10^-decimals for fractions. */
export function purchaseStep(holding: Holding): number {
  return holding.fractional ? 10 ** -holding.fractionalDecimals : 1;
}

/** Market value of a holding in its trading currency. */
export function holdingValue(holding: Holding): number {
  return holding.shares * holding.price;
}

export interface HoldingAnalysis {
  id: string;
  ticker: string;
  /** Value in the trading currency. */
  value: number;
  /** Value in the base currency; `null` when the exchange rate is missing. */
  valueInBase: number | null;
  /** Current share of the portfolio in percent; `null` when it cannot be computed. */
  currentPercent: number | null;
  targetPercent: number;
  /** currentPercent − targetPercent, in percentage points; `null` when unknown. */
  deviation: number | null;
}

export interface PortfolioAnalysis {
  holdings: HoldingAnalysis[];
  /** Total value in the base currency, counting only holdings with a known rate. */
  totalInBase: number;
  /** True when every holding could be converted into the base currency. */
  complete: boolean;
  /** Sum of all target percentages. */
  targetSum: number;
}

/** Values, current allocation and deviation from target for every holding. */
export function analyzePortfolio(portfolio: Portfolio): PortfolioAnalysis {
  const valued = portfolio.holdings.map((holding) => {
    const value = holdingValue(holding);
    const valueInBase =
      convertToBase(value, holding.currency, portfolio.rates, portfolio.baseCurrency) ?? null;
    return { holding, value, valueInBase };
  });

  const complete = valued.every((v) => v.valueInBase !== null);
  const totalInBase = valued.reduce((sum, v) => sum + (v.valueInBase ?? 0), 0);
  const canComputePercent = complete && totalInBase > 0;

  const holdings = valued.map(({ holding, value, valueInBase }): HoldingAnalysis => {
    const currentPercent =
      canComputePercent && valueInBase !== null ? (valueInBase / totalInBase) * 100 : null;
    return {
      id: holding.id,
      ticker: holding.ticker,
      value,
      valueInBase,
      currentPercent,
      targetPercent: holding.targetPercent,
      deviation: currentPercent === null ? null : currentPercent - holding.targetPercent,
    };
  });

  const targetSum = portfolio.holdings.reduce((sum, h) => sum + h.targetPercent, 0);

  return { holdings, totalInBase, complete, targetSum };
}
