import { formatPercent } from './currency';
import { requiredCurrencies } from './fx';
import type { Holding, Portfolio } from './types';

export const MAX_FRACTIONAL_DECIMALS = 6;
/** Allowed difference between the target sum and 100%, in percentage points. */
export const TARGET_SUM_TOLERANCE = 0.01;

export type IssueSeverity = 'error' | 'warning';

export type IssueCode =
  | 'NO_HOLDINGS'
  | 'TICKER_EMPTY'
  | 'TICKER_DUPLICATE'
  | 'SHARES_INVALID'
  | 'SHARES_NOT_WHOLE'
  | 'PRICE_INVALID'
  | 'TARGET_INVALID'
  | 'TARGET_SUM'
  | 'DECIMALS_INVALID'
  | 'RATE_MISSING'
  | 'INVESTMENT_INVALID';

export interface ValidationIssue {
  code: IssueCode;
  severity: IssueSeverity;
  message: string;
  /** Holding the issue belongs to, if any. */
  holdingId?: string;
  /** Field the issue belongs to, for showing the message next to an input. */
  field?: keyof Holding | 'rates' | 'investment';
}

export function hasErrors(issues: readonly ValidationIssue[]): boolean {
  return issues.some((issue) => issue.severity === 'error');
}

function label(holding: Holding, index: number): string {
  const ticker = holding.ticker.trim();
  return ticker === '' ? `Holding ${index + 1}` : ticker;
}

function validateHolding(holding: Holding, index: number): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const name = label(holding, index);
  const add = (
    code: IssueCode,
    field: keyof Holding,
    message: string,
    severity: IssueSeverity = 'error',
  ) => issues.push({ code, severity, message, holdingId: holding.id, field });

  if (holding.ticker.trim() === '') {
    add('TICKER_EMPTY', 'ticker', `${name}: enter a ticker symbol.`);
  }

  if (!Number.isFinite(holding.shares) || holding.shares < 0) {
    add('SHARES_INVALID', 'shares', `${name}: shares owned must be zero or more.`);
  } else if (!holding.fractional && !Number.isInteger(holding.shares)) {
    add(
      'SHARES_NOT_WHOLE',
      'shares',
      `${name}: only whole shares can be bought, but you hold ${holding.shares}. Check the share count.`,
      'warning',
    );
  }

  if (!Number.isFinite(holding.price) || holding.price <= 0) {
    add('PRICE_INVALID', 'price', `${name}: price per share must be greater than zero.`);
  }

  if (
    !Number.isFinite(holding.targetPercent) ||
    holding.targetPercent < 0 ||
    holding.targetPercent > 100
  ) {
    add('TARGET_INVALID', 'targetPercent', `${name}: target must be between 0% and 100%.`);
  }

  if (
    holding.fractional &&
    (!Number.isInteger(holding.fractionalDecimals) ||
      holding.fractionalDecimals < 0 ||
      holding.fractionalDecimals > MAX_FRACTIONAL_DECIMALS)
  ) {
    add(
      'DECIMALS_INVALID',
      'fractionalDecimals',
      `${name}: fractional precision must be a whole number from 0 to ${MAX_FRACTIONAL_DECIMALS}.`,
    );
  }

  return issues;
}

/** Checks a portfolio before calculating. Errors block the calculation; warnings do not. */
export function validatePortfolio(portfolio: Portfolio): ValidationIssue[] {
  const { holdings, baseCurrency, rates } = portfolio;

  if (holdings.length === 0) {
    return [{ code: 'NO_HOLDINGS', severity: 'error', message: 'Add at least one ETF.' }];
  }

  const issues = holdings.flatMap(validateHolding);

  const seen = new Map<string, number>();
  holdings.forEach((holding, index) => {
    const key = holding.ticker.trim().toUpperCase();
    if (key === '') return;
    if (seen.has(key)) {
      issues.push({
        code: 'TICKER_DUPLICATE',
        severity: 'error',
        message: `${label(holding, index)} is listed more than once.`,
        holdingId: holding.id,
        field: 'ticker',
      });
    } else {
      seen.set(key, index);
    }
  });

  const targetsValid = holdings.every((h) => Number.isFinite(h.targetPercent));
  if (targetsValid) {
    const sum = holdings.reduce((total, h) => total + h.targetPercent, 0);
    // Small epsilon so that e.g. 33.33 × 3 = 99.99 counts as within tolerance despite float noise.
    if (Math.abs(sum - 100) > TARGET_SUM_TOLERANCE + 1e-9) {
      issues.push({
        code: 'TARGET_SUM',
        severity: 'error',
        message: `Targets add up to ${formatPercent(sum)}. They must add up to 100%.`,
        field: 'targetPercent',
      });
    }
  }

  for (const currency of requiredCurrencies(holdings, baseCurrency)) {
    const rate = rates[currency];
    if (rate === undefined || !Number.isFinite(rate) || rate <= 0) {
      issues.push({
        code: 'RATE_MISSING',
        severity: 'error',
        message: `Enter a positive exchange rate: 1 ${currency} = ? ${baseCurrency}.`,
        field: 'rates',
      });
    }
  }

  return issues;
}

/** Checks the amount of new money to invest (in the base currency). */
export function validateInvestment(amount: number): ValidationIssue[] {
  if (!Number.isFinite(amount) || amount < 0) {
    return [
      {
        code: 'INVESTMENT_INVALID',
        severity: 'error',
        message: 'Investment amount must be zero or more.',
        field: 'investment',
      },
    ];
  }
  return [];
}
