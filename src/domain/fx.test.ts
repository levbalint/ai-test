import { describe, expect, it } from 'vitest';
import { makeHolding } from '../test/factories';
import { convertToBase, rateToBase, rebaseRates, requiredCurrencies } from './fx';

describe('rateToBase', () => {
  it('is 1 for the base currency, even without an entry', () => {
    expect(rateToBase({}, 'HUF', 'HUF')).toBe(1);
  });

  it('returns the entered rate, or undefined when missing or not positive', () => {
    expect(rateToBase({ EUR: 400 }, 'EUR', 'HUF')).toBe(400);
    expect(rateToBase({}, 'EUR', 'HUF')).toBeUndefined();
    expect(rateToBase({ EUR: 0 }, 'EUR', 'HUF')).toBeUndefined();
    expect(rateToBase({ EUR: -1 }, 'EUR', 'HUF')).toBeUndefined();
    expect(rateToBase({ EUR: Number.NaN }, 'EUR', 'HUF')).toBeUndefined();
  });
});

describe('convertToBase', () => {
  it('multiplies by the rate (1 EUR = 400 HUF)', () => {
    expect(convertToBase(10, 'EUR', { EUR: 400 }, 'HUF')).toBe(4000);
  });

  it('returns undefined when the rate is missing', () => {
    expect(convertToBase(10, 'USD', { EUR: 400 }, 'HUF')).toBeUndefined();
  });
});

describe('requiredCurrencies', () => {
  it('lists non-base currencies once, in order of appearance', () => {
    const holdings = [
      makeHolding({ currency: 'EUR' }),
      makeHolding({ currency: 'HUF' }),
      makeHolding({ currency: 'USD' }),
      makeHolding({ currency: 'EUR' }),
    ];
    expect(requiredCurrencies(holdings, 'HUF')).toEqual(['EUR', 'USD']);
  });
});

describe('rebaseRates', () => {
  it('derives cross rates for the new base', () => {
    // Base HUF: 1 EUR = 400 HUF, 1 USD = 360 HUF. Switch base to EUR.
    const result = rebaseRates({ EUR: 400, USD: 360 }, 'HUF', 'EUR');
    expect(result.HUF).toBeCloseTo(1 / 400, 12);
    expect(result.USD).toBeCloseTo(0.9, 12);
    expect(result.EUR).toBeUndefined();
  });

  it('round-trips back to the original rates', () => {
    const original = { EUR: 400, USD: 360 };
    const back = rebaseRates(rebaseRates(original, 'HUF', 'EUR'), 'EUR', 'HUF');
    expect(back.EUR).toBeCloseTo(400, 9);
    expect(back.USD).toBeCloseTo(360, 9);
  });

  it('drops all rates when the new base had no valid rate', () => {
    expect(rebaseRates({ EUR: 400 }, 'HUF', 'USD')).toEqual({});
  });

  it('skips invalid rates instead of carrying them over', () => {
    const result = rebaseRates({ EUR: 400, USD: 0 }, 'HUF', 'EUR');
    expect(result).toEqual({ HUF: 1 / 400 });
  });

  it('returns a copy when the base does not change', () => {
    const rates = { EUR: 400 };
    const result = rebaseRates(rates, 'HUF', 'HUF');
    expect(result).toEqual(rates);
    expect(result).not.toBe(rates);
  });
});
