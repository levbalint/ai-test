import { describe, expect, it } from 'vitest';
import { fromMinorUnits, toMinorUnits, type CurrencyCode } from '../domain/currency';
import type { Holding, Portfolio } from '../domain/types';
import { makeHolding, makePortfolio } from '../test/factories';
import { randomTargets, seededRandom } from '../test/random';
import { calculatePurchases, type Recommendation } from './index';

function calculate(portfolio: Portfolio, budget: number): Recommendation {
  const result = calculatePurchases(portfolio, budget);
  if (!result.ok) throw new Error(`Unexpected issues: ${JSON.stringify(result.issues)}`);
  return result.recommendation;
}

function byTicker(rec: Recommendation, ticker: string) {
  const row = rec.holdings.find((h) => h.ticker === ticker);
  if (!row) throw new Error(`No row for ${ticker}`);
  return row;
}

/** Checks the hard rules that every recommendation must satisfy. */
function expectValid(portfolio: Portfolio, budget: number, rec: Recommendation) {
  const base = portfolio.baseCurrency;
  const budgetMinor = toMinorUnits(rec.budget, base);
  const investedMinor = toMinorUnits(rec.totalInvested, base);
  expect(budgetMinor).toBeLessThanOrEqual(toMinorUnits(budget, base));
  expect(investedMinor).toBeLessThanOrEqual(budgetMinor);
  expect(toMinorUnits(rec.leftoverCash, base)).toBe(budgetMinor - investedMinor);
  expect(rec.holdings.reduce((sum, h) => sum + toMinorUnits(h.costInBase, base), 0)).toBe(
    investedMinor,
  );

  portfolio.holdings.forEach((holding, i) => {
    const row = rec.holdings[i]!;
    expect(row.sharesToBuy).toBeGreaterThanOrEqual(0);
    const stepsPerShare = holding.fractional ? 10 ** holding.fractionalDecimals : 1;
    const steps = row.sharesToBuy * stepsPerShare;
    // Relative tolerance: multiplying large share counts by 10^6 has floating-point error.
    expect(Math.abs(steps - Math.round(steps))).toBeLessThanOrEqual(1e-9 * Math.max(1, steps));
    if (holding.targetPercent === 0) expect(row.sharesToBuy).toBe(0);
  });
}

// The example from the requirements, §4. Values: 780,000 / 850,000 / 370,000 HUF.
const exampleHoldings = (): Holding[] => [
  makeHolding({
    ticker: 'VUAA',
    shares: 20,
    price: 39_000,
    currency: 'HUF',
    targetPercent: 40,
    fractional: true,
    fractionalDecimals: 3,
  }),
  makeHolding({
    ticker: 'NESG',
    shares: 100,
    price: 8_500,
    currency: 'HUF',
    targetPercent: 40,
    fractional: false,
  }),
  makeHolding({
    ticker: 'IDTP',
    shares: 100,
    price: 3_700,
    currency: 'HUF',
    targetPercent: 20,
    fractional: true,
    fractionalDecimals: 3,
  }),
];

describe('calculatePurchases: requirements example', () => {
  const portfolio = makePortfolio({ baseCurrency: 'HUF', holdings: exampleHoldings() });
  const rec = calculate(portfolio, 200_000);

  it('produces a valid recommendation', () => {
    expectValid(portfolio, 200_000, rec);
    expect(rec.valueBefore).toBe(2_000_000);
  });

  it('buys whole NESG shares only, close to the ideal 30,000 HUF', () => {
    const nesg = byTicker(rec, 'NESG');
    expect(Number.isInteger(nesg.sharesToBuy)).toBe(true);
    expect([3, 4]).toContain(nesg.sharesToBuy);
  });

  it('ends within a quarter point of 40/40/20 and invests nearly everything', () => {
    expect(rec.maxDeviationAfter).toBeLessThan(0.25);
    // Leftover is less than the smallest step of VUAA (0.001 × 39,000 = 39 HUF).
    expect(rec.leftoverCash).toBeLessThan(39);
    expect(rec.notes).toEqual([]);
  });

  it('gives the same answer when the ETFs trade in other currencies', () => {
    // Same prices expressed in USD and EUR: 1 USD = 390 HUF, 1 EUR = 400 HUF.
    const [vuaa, nesg, idtp] = exampleHoldings();
    const multi = makePortfolio({
      baseCurrency: 'HUF',
      rates: { USD: 390, EUR: 400 },
      holdings: [
        { ...vuaa!, currency: 'USD', price: 100 },
        { ...nesg!, currency: 'EUR', price: 21.25 },
        idtp!,
      ],
    });
    const multiRec = calculate(multi, 200_000);
    expectValid(multi, 200_000, multiRec);
    expect(multiRec.holdings.map((h) => h.sharesToBuy)).toEqual(
      rec.holdings.map((h) => h.sharesToBuy),
    );
    const vuaaRow = byTicker(multiRec, 'VUAA');
    expect(vuaaRow.costInTrading * 390).toBeCloseTo(vuaaRow.costInBase, 1);
  });
});

describe('calculatePurchases: scenarios', () => {
  it('rejects an empty portfolio', () => {
    const result = calculatePurchases(makePortfolio(), 1000);
    expect(result).toEqual({
      ok: false,
      issues: [expect.objectContaining({ code: 'NO_HOLDINGS' })],
    });
  });

  it('rejects invalid targets and negative budgets', () => {
    const portfolio = makePortfolio({ holdings: [makeHolding({ targetPercent: 90 })] });
    const result = calculatePurchases(portfolio, -5);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.map((i) => i.code).sort()).toEqual(['INVESTMENT_INVALID', 'TARGET_SUM']);
    }
  });

  it('passes warnings through without blocking', () => {
    const portfolio = makePortfolio({ holdings: [makeHolding({ shares: 2.5 })] });
    const result = calculatePurchases(portfolio, 1000);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.warnings[0]?.code).toBe('SHARES_NOT_WHOLE');
  });

  it('buys nothing with a zero budget', () => {
    const portfolio = makePortfolio({ baseCurrency: 'HUF', holdings: exampleHoldings() });
    const rec = calculate(portfolio, 0);
    expect(rec.holdings.every((h) => h.sharesToBuy === 0)).toBe(true);
    expect(rec.leftoverCash).toBe(0);
    expect(rec.notes).toEqual(['Enter an amount to invest to see recommendations.']);
  });

  it('single whole-share ETF: buys as many shares as fit', () => {
    const portfolio = makePortfolio({ holdings: [makeHolding({ price: 30, shares: 0 })] });
    const rec = calculate(portfolio, 100);
    expect(rec.holdings[0]?.sharesToBuy).toBe(3);
    expect(rec.leftoverCash).toBe(10);
  });

  it('single fractional ETF: invests the budget down to the precision', () => {
    const portfolio = makePortfolio({
      holdings: [makeHolding({ price: 30, fractional: true, fractionalDecimals: 2 })],
    });
    const rec = calculate(portfolio, 100);
    expect(rec.holdings[0]?.sharesToBuy).toBe(3.33);
    expect(rec.totalInvested).toBe(99.9);
    expect(rec.leftoverCash).toBeCloseTo(0.1, 10);
  });

  it('keeps an already balanced portfolio balanced', () => {
    const holding = (ticker: string, target: number) =>
      makeHolding({
        ticker,
        shares: target,
        price: 10,
        targetPercent: target,
        fractional: true,
        fractionalDecimals: 4,
      });
    const portfolio = makePortfolio({
      holdings: [holding('A', 50), holding('B', 30), holding('C', 20)],
    });
    const rec = calculate(portfolio, 100);
    expect(rec.holdings.map((h) => h.sharesToBuy)).toEqual([5, 3, 2]);
    expect(rec.maxDeviationAfter).toBeLessThan(1e-9);
  });

  it('gives nothing to an overweight ETF and explains why', () => {
    const portfolio = makePortfolio({
      holdings: [
        makeHolding({
          ticker: 'BIG',
          shares: 90,
          price: 10,
          targetPercent: 50,
          fractional: true,
          fractionalDecimals: 3,
        }),
        makeHolding({
          ticker: 'SMALL',
          shares: 10,
          price: 10,
          targetPercent: 50,
          fractional: true,
          fractionalDecimals: 3,
        }),
      ],
    });
    const rec = calculate(portfolio, 100);
    expect(byTicker(rec, 'BIG').sharesToBuy).toBe(0);
    expect(byTicker(rec, 'SMALL').sharesToBuy).toBe(10);
    expect(rec.notes).toEqual(['BIG is already above its target, so no new money goes to it.']);
    // The target cannot be reached with this budget; the result is still valid.
    // SMALL ends at 200 of 1,100 = 18.18%, still far below its 50% target.
    expect(byTicker(rec, 'SMALL').percentAfter).toBeCloseTo((200 / 1100) * 100, 9);
  });

  it('small budget goes to the most underweight ETF', () => {
    const portfolio = makePortfolio({
      holdings: [
        makeHolding({ ticker: 'A', shares: 50, price: 10, targetPercent: 50 }),
        makeHolding({ ticker: 'B', shares: 40, price: 10, targetPercent: 50 }),
      ],
    });
    const rec = calculate(portfolio, 25);
    expect(rec.holdings.map((h) => h.sharesToBuy)).toEqual([0, 2]);
  });

  it('large budget reaches the targets almost exactly', () => {
    const portfolio = makePortfolio({ baseCurrency: 'HUF', holdings: exampleHoldings() });
    const rec = calculate(portfolio, 50_000_000);
    expectValid(portfolio, 50_000_000, rec);
    expect(rec.maxDeviationAfter).toBeLessThan(0.01);
  });

  it('tells the user when the budget is below one share', () => {
    const portfolio = makePortfolio({
      baseCurrency: 'HUF',
      holdings: [
        makeHolding({ ticker: 'NESG', price: 8_500, currency: 'HUF', targetPercent: 100 }),
      ],
    });
    const rec = calculate(portfolio, 5_000);
    expect(rec.holdings[0]?.sharesToBuy).toBe(0);
    expect(rec.leftoverCash).toBe(5_000);
    expect(rec.notes).toEqual([
      'The budget is less than one share of NESG (8,500 HUF), so nothing is bought.',
    ]);
  });

  it('never buys an ETF with a 0% target', () => {
    const portfolio = makePortfolio({
      holdings: [
        makeHolding({
          ticker: 'OLD',
          shares: 0,
          price: 1,
          targetPercent: 0,
          fractional: true,
          fractionalDecimals: 2,
        }),
        makeHolding({ ticker: 'NEW', shares: 1, price: 50, targetPercent: 100 }),
      ],
    });
    const rec = calculate(portfolio, 1000);
    expect(byTicker(rec, 'OLD').sharesToBuy).toBe(0);
    expect(byTicker(rec, 'NEW').sharesToBuy).toBe(20);
  });

  it('handles a brand-new portfolio with nothing owned yet', () => {
    const portfolio = makePortfolio({
      holdings: [
        makeHolding({
          ticker: 'A',
          shares: 0,
          price: 10,
          targetPercent: 70,
          fractional: true,
          fractionalDecimals: 2,
        }),
        makeHolding({
          ticker: 'B',
          shares: 0,
          price: 10,
          targetPercent: 30,
          fractional: true,
          fractionalDecimals: 2,
        }),
      ],
    });
    const rec = calculate(portfolio, 1000);
    expect(rec.holdings.map((h) => h.sharesToBuy)).toEqual([70, 30]);
    expect(rec.holdings[0]?.percentBefore).toBeNull();
    expect(rec.holdings[0]?.percentAfter).toBeCloseTo(70, 9);
  });

  it('avoids floating-point surprises (3 × 0.10 fits a 0.30 budget)', () => {
    const portfolio = makePortfolio({ holdings: [makeHolding({ shares: 0, price: 0.1 })] });
    const rec = calculate(portfolio, 0.3);
    expect(rec.holdings[0]?.sharesToBuy).toBe(3);
    expect(rec.leftoverCash).toBe(0);
  });

  it('rounds cross-currency costs up, so the budget is never exceeded', () => {
    // 1 share = 1.005 USD × 1.333 = 1.339665 EUR, rounded up to 1.34 EUR.
    const portfolio = makePortfolio({
      baseCurrency: 'EUR',
      rates: { USD: 1.333 },
      holdings: [makeHolding({ shares: 0, price: 1.005, currency: 'USD' })],
    });
    const rec = calculate(portfolio, 4.02);
    expect(rec.holdings[0]?.sharesToBuy).toBe(3);
    expect(rec.totalInvested).toBe(4.02);
  });
});

describe('calculatePurchases: random portfolios always obey the rules', () => {
  it('across currencies, precisions and budgets', () => {
    const random = seededRandom(5150);
    const currencies: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'HUF'];
    for (let run = 0; run < 150; run++) {
      const count = random.int(1, 6);
      const base = random.pick(currencies);
      const targets = randomTargets(random, count);
      const holdings = targets.map((targetPercent, i) => {
        const fractional = random.next() < 0.5;
        return makeHolding({
          ticker: `T${i}`,
          shares: random.int(0, 200),
          price: random.int(100, 5_000_000) / 100,
          currency: random.pick(currencies),
          targetPercent,
          fractional,
          fractionalDecimals: fractional ? random.int(0, 6) : 0,
        });
      });
      const rates = { USD: 360, EUR: 400, GBP: 470, HUF: 1 };
      const portfolio = makePortfolio({
        baseCurrency: base,
        holdings,
        rates: Object.fromEntries(currencies.map((c) => [c, rates[c] / rates[base]])),
      });
      const budget = fromMinorUnits(random.int(0, 100_000_000), base);
      try {
        expectValid(portfolio, budget, calculate(portfolio, budget));
      } catch (error) {
        throw new Error(`Run ${run} failed`, { cause: error });
      }
    }
  });
});
