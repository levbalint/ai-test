import { describe, expect, it } from 'vitest';
import { makeHolding, makePortfolio } from '../test/factories';
import type { Holding } from './types';
import { hasErrors, validateInvestment, validatePortfolio, type IssueCode } from './validation';

function codes(holdings: Holding[], rates = {}) {
  return validatePortfolio(makePortfolio({ baseCurrency: 'USD', holdings, rates })).map(
    (issue) => issue.code,
  );
}

describe('validatePortfolio', () => {
  it('accepts a valid portfolio', () => {
    const issues = validatePortfolio(
      makePortfolio({
        baseCurrency: 'HUF',
        rates: { EUR: 400 },
        holdings: [
          makeHolding({ ticker: 'A', currency: 'EUR', targetPercent: 60 }),
          makeHolding({
            ticker: 'B',
            currency: 'HUF',
            targetPercent: 40,
            fractional: true,
            fractionalDecimals: 3,
            shares: 1.234,
          }),
        ],
      }),
    );
    expect(issues).toEqual([]);
  });

  it('requires at least one holding', () => {
    expect(codes([])).toEqual(['NO_HOLDINGS']);
  });

  it.each<[string, Partial<Holding>, IssueCode]>([
    ['empty ticker', { ticker: '   ' }, 'TICKER_EMPTY'],
    ['negative shares', { shares: -1 }, 'SHARES_INVALID'],
    ['non-numeric shares', { shares: Number.NaN }, 'SHARES_INVALID'],
    ['zero price', { price: 0 }, 'PRICE_INVALID'],
    ['negative price', { price: -5 }, 'PRICE_INVALID'],
    ['infinite price', { price: Number.POSITIVE_INFINITY }, 'PRICE_INVALID'],
    ['target above 100', { targetPercent: 101 }, 'TARGET_INVALID'],
    ['negative target', { targetPercent: -1 }, 'TARGET_INVALID'],
    ['too many decimals', { fractional: true, fractionalDecimals: 7 }, 'DECIMALS_INVALID'],
    ['non-integer decimals', { fractional: true, fractionalDecimals: 1.5 }, 'DECIMALS_INVALID'],
  ])('flags %s', (_name, overrides, code) => {
    const issues = validatePortfolio(makePortfolio({ holdings: [makeHolding(overrides)] }));
    const issue = issues.find((i) => i.code === code);
    expect(issue).toBeDefined();
    expect(issue?.severity).toBe('error');
  });

  it('ignores decimals for whole-share holdings', () => {
    expect(codes([makeHolding({ fractional: false, fractionalDecimals: 99 })])).toEqual([]);
  });

  it('only warns when a whole-share holding is fractional', () => {
    const issues = validatePortfolio(
      makePortfolio({
        holdings: [makeHolding({ ticker: 'NESG', shares: 12.5, fractional: false })],
      }),
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      code: 'SHARES_NOT_WHOLE',
      severity: 'warning',
      field: 'shares',
    });
    expect(hasErrors(issues)).toBe(false);
  });

  it('flags duplicate tickers, ignoring case and spaces', () => {
    const issues = validatePortfolio(
      makePortfolio({
        holdings: [
          makeHolding({ id: 'first', ticker: 'VUAA', targetPercent: 50 }),
          makeHolding({ id: 'second', ticker: ' vuaa ', targetPercent: 50 }),
        ],
      }),
    );
    expect(issues).toEqual([
      expect.objectContaining({ code: 'TICKER_DUPLICATE', holdingId: 'second' }),
    ]);
  });

  it('requires targets to add up to 100%', () => {
    const holdings = [
      makeHolding({ ticker: 'A', targetPercent: 40 }),
      makeHolding({ ticker: 'B', targetPercent: 40 }),
    ];
    const issues = validatePortfolio(makePortfolio({ holdings }));
    expect(issues).toEqual([expect.objectContaining({ code: 'TARGET_SUM' })]);
    expect(issues[0]?.message).toContain('80.00%');
  });

  it('accepts targets within 0.01 points of 100%', () => {
    const third = (ticker: string) => makeHolding({ ticker, targetPercent: 33.33 });
    expect(codes([third('A'), third('B'), third('C')])).toEqual([]);
    const off = (ticker: string) => makeHolding({ ticker, targetPercent: 33.3 });
    expect(codes([off('A'), off('B'), off('C')])).toEqual(['TARGET_SUM']);
  });

  it('allows a 0% target', () => {
    expect(
      codes([
        makeHolding({ ticker: 'A', targetPercent: 0 }),
        makeHolding({ ticker: 'B', targetPercent: 100 }),
      ]),
    ).toEqual([]);
  });

  it('requires a positive rate for every non-base currency', () => {
    const holdings = [
      makeHolding({ ticker: 'A', currency: 'EUR', targetPercent: 50 }),
      makeHolding({ ticker: 'B', currency: 'GBP', targetPercent: 50 }),
    ];
    const issues = validatePortfolio(
      makePortfolio({ baseCurrency: 'USD', holdings, rates: { EUR: 1.1, GBP: 0 } }),
    );
    expect(issues).toEqual([expect.objectContaining({ code: 'RATE_MISSING', field: 'rates' })]);
    expect(issues[0]?.message).toBe('Enter a positive exchange rate: 1 GBP = ? USD.');
  });
});

describe('validateInvestment', () => {
  it('accepts zero and positive amounts', () => {
    expect(validateInvestment(0)).toEqual([]);
    expect(validateInvestment(200_000)).toEqual([]);
  });

  it('rejects negative or non-numeric amounts', () => {
    expect(validateInvestment(-1)[0]?.code).toBe('INVESTMENT_INVALID');
    expect(validateInvestment(Number.NaN)[0]?.code).toBe('INVESTMENT_INVALID');
  });
});
