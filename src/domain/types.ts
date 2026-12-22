import type { CurrencyCode } from './currency';

/** One ETF position in the portfolio. */
export interface Holding {
  id: string;
  /** Ticker symbol, e.g. "VUAA". */
  ticker: string;
  /** Optional display name; empty string when not set. */
  name: string;
  /** Number of shares currently owned. May be fractional. */
  shares: number;
  /** Current price of one share, in the trading currency. */
  price: number;
  /** Currency the ETF trades in. */
  currency: CurrencyCode;
  /** Target allocation, in percent (0–100). */
  targetPercent: number;
  /** Whether the broker allows buying fractional shares of this ETF. */
  fractional: boolean;
  /** Decimal places allowed when buying fractions (0–6). Ignored when `fractional` is false. */
  fractionalDecimals: number;
}

/**
 * Manually entered exchange rates.
 * `rates[X] = r` means: 1 X = r units of the base currency.
 * The base currency itself never needs an entry (its rate is always 1).
 */
export type ExchangeRates = Partial<Record<CurrencyCode, number>>;

export interface Portfolio {
  baseCurrency: CurrencyCode;
  holdings: Holding[];
  rates: ExchangeRates;
}
