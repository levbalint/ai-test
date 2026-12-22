import { describe, expect, it } from 'vitest';
import { appReducer, createInitialState, type AppState } from './appState';
import { createExampleState } from './example';
import { calculatePurchases } from '../engine';

const start = (): AppState => createInitialState('HUF');

describe('appReducer', () => {
  it('adds a blank holding in the base currency', () => {
    const state = appReducer(start(), { type: 'holdingAdded', id: 'a' });
    expect(state.portfolio.holdings).toEqual([
      expect.objectContaining({ id: 'a', ticker: '', currency: 'HUF', fractional: false }),
    ]);
  });

  it('updates only the given holding and never changes its id', () => {
    let state = appReducer(start(), { type: 'holdingAdded', id: 'a' });
    state = appReducer(state, { type: 'holdingAdded', id: 'b' });
    state = appReducer(state, {
      type: 'holdingUpdated',
      id: 'b',
      changes: { ticker: 'NESG', fractional: true, id: 'hacked' } as never,
    });
    expect(state.portfolio.holdings[0]?.ticker).toBe('');
    expect(state.portfolio.holdings[1]).toMatchObject({
      id: 'b',
      ticker: 'NESG',
      fractional: true,
    });
  });

  it('removes a holding', () => {
    let state = appReducer(start(), { type: 'holdingAdded', id: 'a' });
    state = appReducer(state, { type: 'holdingRemoved', id: 'a' });
    expect(state.portfolio.holdings).toEqual([]);
  });

  it('converts exchange rates when the base currency changes', () => {
    let state = appReducer(start(), { type: 'rateChanged', currency: 'EUR', rate: 400 });
    state = appReducer(state, { type: 'rateChanged', currency: 'USD', rate: 360 });
    state = appReducer(state, { type: 'baseCurrencyChanged', currency: 'EUR' });
    expect(state.portfolio.baseCurrency).toBe('EUR');
    expect(state.portfolio.rates.HUF).toBeCloseTo(1 / 400, 12);
    expect(state.portfolio.rates.USD).toBeCloseTo(0.9, 12);
  });

  it('sets and clears a rate', () => {
    let state = appReducer(start(), { type: 'rateChanged', currency: 'EUR', rate: 400 });
    state = appReducer(state, { type: 'rateChanged', currency: 'EUR', rate: undefined });
    expect(state.portfolio.rates).toEqual({});
  });

  it('sets the investment amount', () => {
    expect(appReducer(start(), { type: 'investmentChanged', amount: 5000 }).investment).toBe(5000);
  });

  it('resets to an empty portfolio but keeps the base currency', () => {
    const state = appReducer(createExampleState(), { type: 'reset' });
    expect(state).toEqual(createInitialState('HUF'));
  });
});

describe('example portfolio', () => {
  it('matches the requirements example and can be calculated', () => {
    const example = createExampleState();
    const values = example.portfolio.holdings.map((h) => h.shares * h.price);
    expect(values).toEqual([780_000, 850_000, 370_000]);
    expect(calculatePurchases(example.portfolio, example.investment).ok).toBe(true);
  });
});
