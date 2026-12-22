import { describe, expect, it } from 'vitest';
import {
  formatMoney,
  formatPercent,
  formatShares,
  fromMinorUnits,
  isCurrencyCode,
  toMinorUnits,
  toMinorUnitsCeil,
  toMinorUnitsFloor,
} from './currency';

describe('isCurrencyCode', () => {
  it('accepts supported codes and rejects anything else', () => {
    expect(isCurrencyCode('HUF')).toBe(true);
    expect(isCurrencyCode('huf')).toBe(false);
    expect(isCurrencyCode('JPY')).toBe(false);
    expect(isCurrencyCode(42)).toBe(false);
  });
});

describe('minor units', () => {
  it('rounds to the nearest cent', () => {
    expect(toMinorUnits(12.345, 'USD')).toBe(1235);
    expect(toMinorUnits(-12.345, 'USD')).toBe(-1235);
    expect(toMinorUnits(0.1 + 0.2, 'USD')).toBe(30);
  });

  it('rounds costs up and budgets down', () => {
    expect(toMinorUnitsCeil(10.001, 'EUR')).toBe(1001);
    expect(toMinorUnitsFloor(10.009, 'EUR')).toBe(1000);
  });

  it('ignores floating-point noise when rounding up or down', () => {
    // 1.1 * 3 = 3.3000000000000003 must not become 331 cents.
    expect(toMinorUnitsCeil(1.1 * 3, 'USD')).toBe(330);
    // 0.7 * 3 = 2.0999999999999996 must not become 209 cents.
    expect(toMinorUnitsFloor(0.7 * 3, 'USD')).toBe(210);
  });

  it('converts back from minor units', () => {
    expect(fromMinorUnits(123456, 'HUF')).toBe(1234.56);
  });
});

describe('formatting', () => {
  it('formats money with the currency code', () => {
    expect(formatMoney(1234.5, 'USD')).toBe('1,234.50 USD');
    expect(formatMoney(200000, 'HUF')).toBe('200,000 HUF');
  });

  it('formats percentages and shares', () => {
    expect(formatPercent(40)).toBe('40.00%');
    expect(formatPercent(12.345, 1)).toBe('12.3%');
    expect(formatShares(3)).toBe('3');
    expect(formatShares(1.25)).toBe('1.25');
    expect(formatShares(0.1234567)).toBe('0.123457');
  });
});
