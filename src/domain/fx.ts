import type { CurrencyCode } from './currency';
import type { ExchangeRates, Holding } from './types';

/**
 * Rate for converting `currency` into the base currency (1 currency = rate base).
 * Returns 1 for the base currency itself and `undefined` when no usable rate is set.
 */
export function rateToBase(
  rates: ExchangeRates,
  currency: CurrencyCode,
  baseCurrency: CurrencyCode,
): number | undefined {
  if (currency === baseCurrency) return 1;
  const rate = rates[currency];
  return rate !== undefined && Number.isFinite(rate) && rate > 0 ? rate : undefined;
}

/** Converts an amount into the base currency, or `undefined` when the rate is missing. */
export function convertToBase(
  amount: number,
  currency: CurrencyCode,
  rates: ExchangeRates,
  baseCurrency: CurrencyCode,
): number | undefined {
  const rate = rateToBase(rates, currency, baseCurrency);
  return rate === undefined ? undefined : amount * rate;
}

/** Currencies (other than the base) that holdings trade in, in first-seen order. */
export function requiredCurrencies(
  holdings: readonly Holding[],
  baseCurrency: CurrencyCode,
): CurrencyCode[] {
  const result: CurrencyCode[] = [];
  for (const holding of holdings) {
    if (holding.currency !== baseCurrency && !result.includes(holding.currency)) {
      result.push(holding.currency);
    }
  }
  return result;
}

/**
 * Re-expresses rates against a new base currency using cross rates:
 * newRate(X) = oldRate(X) / oldRate(newBase). The old base gets 1 / oldRate(newBase).
 * Rates that cannot be derived (the new base had no valid rate) are dropped,
 * so the user is asked to enter them again instead of seeing wrong numbers.
 */
export function rebaseRates(
  rates: ExchangeRates,
  oldBase: CurrencyCode,
  newBase: CurrencyCode,
): ExchangeRates {
  if (oldBase === newBase) return { ...rates };
  const newBaseInOld = rateToBase(rates, newBase, oldBase);
  if (newBaseInOld === undefined) return {};

  const result: ExchangeRates = { [oldBase]: 1 / newBaseInOld };
  for (const [code, rate] of Object.entries(rates) as [CurrencyCode, number][]) {
    if (code === newBase || code === oldBase) continue;
    if (rateToBase(rates, code, oldBase) === undefined) continue;
    result[code] = rate / newBaseInOld;
  }
  return result;
}
