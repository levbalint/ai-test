export const CURRENCY_CODES = ['USD', 'EUR', 'GBP', 'HUF'] as const;

export type CurrencyCode = (typeof CURRENCY_CODES)[number];

interface CurrencyInfo {
  name: string;
  /** Decimal places of the smallest money unit, used for exact budget arithmetic. */
  minorDigits: number;
  /** Decimal places shown in the UI. */
  displayDigits: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyInfo> = {
  USD: { name: 'US dollar', minorDigits: 2, displayDigits: 2 },
  EUR: { name: 'Euro', minorDigits: 2, displayDigits: 2 },
  GBP: { name: 'British pound', minorDigits: 2, displayDigits: 2 },
  HUF: { name: 'Hungarian forint', minorDigits: 2, displayDigits: 0 },
};

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && (CURRENCY_CODES as readonly string[]).includes(value);
}

/**
 * Digits used to absorb floating-point noise before rounding to whole minor units,
 * e.g. 1234.5000000001 cents is treated as 1234.5 cents.
 */
const NOISE_DIGITS = 6;

function stripNoise(value: number): number {
  return Number(value.toFixed(NOISE_DIGITS));
}

function scale(currency: CurrencyCode): number {
  return 10 ** CURRENCIES[currency].minorDigits;
}

/** Converts an amount to whole minor units (e.g. cents), rounding half away from zero. */
export function toMinorUnits(amount: number, currency: CurrencyCode): number {
  const scaled = stripNoise(amount * scale(currency));
  return Math.sign(scaled) * Math.round(Math.abs(scaled));
}

/** Converts a cost to whole minor units, always rounding up, so costs are never understated. */
export function toMinorUnitsCeil(amount: number, currency: CurrencyCode): number {
  return Math.ceil(stripNoise(amount * scale(currency)));
}

/** Converts a budget to whole minor units, always rounding down, so budgets are never overstated. */
export function toMinorUnitsFloor(amount: number, currency: CurrencyCode): number {
  return Math.floor(stripNoise(amount * scale(currency)));
}

export function fromMinorUnits(minor: number, currency: CurrencyCode): number {
  return minor / scale(currency);
}

const LOCALE = 'en-US';

/** Formats money as e.g. "1,234.56 USD" or "200,000 HUF". */
export function formatMoney(amount: number, currency: CurrencyCode): string {
  const digits = CURRENCIES[currency].displayDigits;
  const number = new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
  return `${number} ${currency}`;
}

/** Formats a percentage value (already in percent) as e.g. "40.00%". */
export function formatPercent(percent: number, digits = 2): string {
  return `${new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(percent)}%`;
}

/** Formats a share quantity with up to `maxDigits` decimals, dropping trailing zeros. */
export function formatShares(shares: number, maxDigits = 6): string {
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: maxDigits }).format(shares);
}
