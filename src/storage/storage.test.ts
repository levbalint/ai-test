import { describe, expect, it } from 'vitest';
import { createExampleState } from '../state/example';
import { createInitialState } from '../state/appState';
import {
  BACKUP_KEY,
  loadState,
  saveState,
  STORAGE_KEY,
  STORAGE_VERSION,
  type KeyValueStorage,
} from './storage';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: KeyValueStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
  return { storage, data };
}

const stored = (data: unknown, version = STORAGE_VERSION) =>
  memoryStorage({ [STORAGE_KEY]: JSON.stringify({ version, data }) });

describe('saveState and loadState', () => {
  it('round-trips the state', () => {
    const { storage } = memoryStorage();
    const state = createExampleState();
    expect(saveState(storage, state)).toBe(true);
    expect(loadState(storage)).toEqual({ state, status: 'loaded' });
  });

  it('writes a versioned envelope', () => {
    const { storage, data } = memoryStorage();
    saveState(storage, createInitialState());
    expect(JSON.parse(data.get(STORAGE_KEY)!)).toMatchObject({ version: STORAGE_VERSION });
  });

  it('starts empty when nothing is saved or storage is unavailable', () => {
    expect(loadState(memoryStorage().storage)).toEqual({
      state: createInitialState(),
      status: 'empty',
    });
    expect(loadState(undefined).status).toBe('empty');
  });

  it('reports failure when the browser refuses to save', () => {
    const full: KeyValueStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    expect(saveState(full, createInitialState())).toBe(false);
    expect(saveState(undefined, createInitialState())).toBe(false);
  });
});

describe('loadState with bad data', () => {
  it.each([
    ['broken JSON', '{not json'],
    ['no version', JSON.stringify({ data: {} })],
    ['wrong shape', JSON.stringify({ version: 1, data: { portfolio: 'nope' } })],
    [
      'unknown base currency',
      JSON.stringify({ version: 1, data: { portfolio: { baseCurrency: 'XXX', holdings: [] } } }),
    ],
    ['newer version', JSON.stringify({ version: STORAGE_VERSION + 1, data: {} })],
  ])('starts fresh on %s and keeps a backup', (_name, raw) => {
    const { storage, data } = memoryStorage({ [STORAGE_KEY]: raw });
    const result = loadState(storage);
    expect(result).toEqual({ state: createInitialState(), status: 'reset' });
    expect(data.get(BACKUP_KEY)).toBe(raw);
  });

  it('drops invalid holdings and rates but keeps the rest', () => {
    const example = createExampleState();
    const [good] = example.portfolio.holdings;
    const { storage, data } = stored({
      portfolio: {
        baseCurrency: 'HUF',
        holdings: [good, { id: 'x', ticker: 'BAD', price: 'free' }, good],
        rates: { EUR: 400, USD: -1, JPY: 2 },
      },
      investment: -50,
    });

    const result = loadState(storage);

    expect(result.status).toBe('repaired');
    expect(result.state.portfolio.holdings).toEqual([good]);
    expect(result.state.portfolio.rates).toEqual({ EUR: 400 });
    expect(result.state.investment).toBe(0);
    expect(data.has(BACKUP_KEY)).toBe(true);
  });

  it('fills in a missing optional name', () => {
    const [holding] = createExampleState().portfolio.holdings;
    const withoutName: Partial<typeof holding> = { ...holding };
    delete withoutName?.name;
    const { storage } = stored({
      portfolio: { baseCurrency: 'HUF', holdings: [withoutName], rates: {} },
      investment: 0,
    });
    const result = loadState(storage);
    expect(result.status).toBe('loaded');
    expect(result.state.portfolio.holdings[0]?.name).toBe('');
  });
});
