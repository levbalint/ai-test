import { describe, expect, it } from 'vitest';
import { makeHolding, makePortfolio } from '../test/factories';
import { analyzePortfolio, holdingValue, purchaseStep } from './portfolio';

describe('purchaseStep', () => {
  it('is 1 for whole shares, regardless of decimals', () => {
    expect(purchaseStep(makeHolding({ fractional: false, fractionalDecimals: 3 }))).toBe(1);
  });

  it('is 10^-decimals for fractional shares', () => {
    expect(purchaseStep(makeHolding({ fractional: true, fractionalDecimals: 3 }))).toBe(0.001);
    expect(purchaseStep(makeHolding({ fractional: true, fractionalDecimals: 0 }))).toBe(1);
  });
});

describe('holdingValue', () => {
  it('is shares times price', () => {
    expect(holdingValue(makeHolding({ shares: 2.5, price: 40 }))).toBe(100);
  });
});

describe('analyzePortfolio', () => {
  it('handles an empty portfolio', () => {
    const result = analyzePortfolio(makePortfolio());
    expect(result).toEqual({ holdings: [], totalInBase: 0, complete: true, targetSum: 0 });
  });

  it('computes values, allocation and deviation across currencies', () => {
    // Base HUF. 1 EUR = 400 HUF.
    // A: 100 × 10 EUR = 1,000 EUR = 400,000 HUF; B: 60 × 10,000 HUF = 600,000 HUF.
    const portfolio = makePortfolio({
      baseCurrency: 'HUF',
      rates: { EUR: 400 },
      holdings: [
        makeHolding({
          id: 'a',
          ticker: 'A',
          shares: 100,
          price: 10,
          currency: 'EUR',
          targetPercent: 50,
        }),
        makeHolding({
          id: 'b',
          ticker: 'B',
          shares: 60,
          price: 10000,
          currency: 'HUF',
          targetPercent: 50,
        }),
      ],
    });

    const result = analyzePortfolio(portfolio);

    expect(result.totalInBase).toBe(1_000_000);
    expect(result.complete).toBe(true);
    expect(result.targetSum).toBe(100);
    const [a, b] = result.holdings;
    expect(a).toMatchObject({ value: 1000, valueInBase: 400_000, targetPercent: 50 });
    expect(a?.currentPercent).toBeCloseTo(40);
    expect(a?.deviation).toBeCloseTo(-10);
    expect(b?.currentPercent).toBeCloseTo(60);
    expect(b?.deviation).toBeCloseTo(10);
  });

  it('matches the example from the requirements (values in HUF)', () => {
    const holding = (ticker: string, value: number, targetPercent: number) =>
      makeHolding({ ticker, shares: 1, price: value, currency: 'HUF', targetPercent });
    const result = analyzePortfolio(
      makePortfolio({
        baseCurrency: 'HUF',
        holdings: [
          holding('VUAA', 780_000, 40),
          holding('NESG', 850_000, 40),
          holding('IDTP', 370_000, 20),
        ],
      }),
    );
    expect(result.totalInBase).toBe(2_000_000);
    expect(result.holdings.map((h) => h.currentPercent)).toEqual([39, 42.5, 18.5]);
    expect(result.holdings.map((h) => h.deviation)).toEqual([-1, 2.5, -1.5]);
  });

  it('marks results incomplete and leaves percentages unknown when a rate is missing', () => {
    const result = analyzePortfolio(
      makePortfolio({
        baseCurrency: 'HUF',
        holdings: [
          makeHolding({ currency: 'HUF', targetPercent: 50 }),
          makeHolding({ currency: 'USD', targetPercent: 50 }),
        ],
      }),
    );
    expect(result.complete).toBe(false);
    expect(result.totalInBase).toBe(1000);
    expect(result.holdings[1]?.valueInBase).toBeNull();
    expect(result.holdings.every((h) => h.currentPercent === null && h.deviation === null)).toBe(
      true,
    );
  });

  it('leaves percentages unknown when the portfolio is worth nothing yet', () => {
    const result = analyzePortfolio(makePortfolio({ holdings: [makeHolding({ shares: 0 })] }));
    expect(result.totalInBase).toBe(0);
    expect(result.holdings[0]?.currentPercent).toBeNull();
  });
});
