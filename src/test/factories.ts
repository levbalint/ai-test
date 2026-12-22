import type { Holding, Portfolio } from '../domain/types';

let nextId = 1;

/** Builds a valid holding; override any field per test. */
export function makeHolding(overrides: Partial<Holding> = {}): Holding {
  return {
    id: `h${nextId++}`,
    ticker: 'ETF',
    name: '',
    shares: 10,
    price: 100,
    currency: 'USD',
    targetPercent: 100,
    fractional: false,
    fractionalDecimals: 0,
    ...overrides,
  };
}

export function makePortfolio(overrides: Partial<Portfolio> = {}): Portfolio {
  return { baseCurrency: 'USD', holdings: [], rates: {}, ...overrides };
}
