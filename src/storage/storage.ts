import { isCurrencyCode, type CurrencyCode } from '../domain/currency';
import type { ExchangeRates, Holding } from '../domain/types';
import { createInitialState, type AppState } from '../state/appState';

export const STORAGE_KEY = 'etf-portfolio-calculator';
/** Where unreadable saved data is copied before it is replaced, so nothing is lost silently. */
export const BACKUP_KEY = `${STORAGE_KEY}:backup`;
export const STORAGE_VERSION = 1;

/** The minimal part of the Web Storage API we use; tests pass a fake. */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

interface StoredEnvelope {
  version: number;
  data: unknown;
}

export type LoadStatus =
  /** Nothing saved yet. */
  | 'empty'
  | 'loaded'
  /** Saved data was unreadable or from a newer app version; started fresh (backup kept). */
  | 'reset'
  /** Some parts were invalid and dropped; the rest was kept. */
  | 'repaired';

export interface LoadResult {
  state: AppState;
  status: LoadStatus;
}

/**
 * Upgrades stored data from one version to the next. Key: the version being upgraded *from*.
 * Example for a future v2: `1: (data) => ({ ...data, newField: defaultValue })`.
 */
const MIGRATIONS: Record<number, (data: unknown) => unknown> = {};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** Rebuilds a holding from stored data, or returns null when it cannot be trusted. */
function readHolding(value: unknown): Holding | null {
  if (!isRecord(value)) return null;
  const {
    id,
    ticker,
    name,
    shares,
    price,
    currency,
    targetPercent,
    fractional,
    fractionalDecimals,
  } = value;
  if (typeof id !== 'string' || id === '' || typeof ticker !== 'string') return null;
  if (!isCurrencyCode(currency)) return null;
  if (!isFiniteNumber(shares) || !isFiniteNumber(price) || !isFiniteNumber(targetPercent)) {
    return null;
  }
  if (typeof fractional !== 'boolean' || !isFiniteNumber(fractionalDecimals)) return null;
  return {
    id,
    ticker,
    name: typeof name === 'string' ? name : '',
    shares,
    price,
    currency,
    targetPercent,
    fractional,
    fractionalDecimals,
  };
}

function readRates(value: unknown): { rates: ExchangeRates; dropped: boolean } {
  const rates: ExchangeRates = {};
  if (!isRecord(value)) return { rates, dropped: value !== undefined };
  let dropped = false;
  for (const [code, rate] of Object.entries(value)) {
    if (isCurrencyCode(code) && isFiniteNumber(rate) && rate > 0) rates[code] = rate;
    else dropped = true;
  }
  return { rates, dropped };
}

/** Validates current-version data. Returns null when the overall shape is wrong. */
function readState(data: unknown): { state: AppState; repaired: boolean } | null {
  if (!isRecord(data) || !isRecord(data.portfolio)) return null;
  const { baseCurrency, holdings, rates } = data.portfolio;
  if (!isCurrencyCode(baseCurrency) || !Array.isArray(holdings)) return null;

  const readHoldings = holdings.map(readHolding);
  const validHoldings = readHoldings.filter((h): h is Holding => h !== null);
  const uniqueHoldings = validHoldings.filter(
    (h, i) => validHoldings.findIndex((other) => other.id === h.id) === i,
  );
  const readRatesResult = readRates(rates);
  const investment = isFiniteNumber(data.investment) && data.investment >= 0 ? data.investment : 0;

  return {
    state: {
      portfolio: {
        baseCurrency: baseCurrency as CurrencyCode,
        holdings: uniqueHoldings,
        rates: readRatesResult.rates,
      },
      investment,
    },
    repaired:
      uniqueHoldings.length !== holdings.length ||
      readRatesResult.dropped ||
      investment !== data.investment,
  };
}

function backup(storage: KeyValueStorage, raw: string) {
  try {
    storage.setItem(BACKUP_KEY, raw);
  } catch {
    // Storage full or unavailable: nothing more we can do.
  }
}

/** Loads saved state. Never throws: bad or missing data falls back to an empty portfolio. */
export function loadState(storage: KeyValueStorage | undefined): LoadResult {
  const fresh = (status: LoadStatus): LoadResult => ({ state: createInitialState(), status });
  if (!storage) return fresh('empty');

  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return fresh('empty');
  }
  if (raw === null) return fresh('empty');

  const giveUp = () => {
    backup(storage, raw);
    return fresh('reset');
  };

  let envelope: unknown;
  try {
    envelope = JSON.parse(raw);
  } catch {
    return giveUp();
  }
  if (!isRecord(envelope) || !Number.isInteger(envelope.version)) return giveUp();

  let { version, data } = envelope as unknown as StoredEnvelope;
  // Data from a newer version of the app: don't guess, start fresh but keep a backup.
  if (version > STORAGE_VERSION || version < 1) return giveUp();
  while (version < STORAGE_VERSION) {
    const migrate = MIGRATIONS[version];
    if (!migrate) return giveUp();
    data = migrate(data);
    version++;
  }

  const result = readState(data);
  if (!result) return giveUp();
  if (result.repaired) backup(storage, raw);
  return { state: result.state, status: result.repaired ? 'repaired' : 'loaded' };
}

/** Saves state. Returns false when the browser refuses (e.g. storage full or disabled). */
export function saveState(storage: KeyValueStorage | undefined, state: AppState): boolean {
  if (!storage) return false;
  const envelope: StoredEnvelope = { version: STORAGE_VERSION, data: state };
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

/** The browser's localStorage, or undefined where it is unavailable (e.g. blocked cookies). */
export function browserStorage(): KeyValueStorage | undefined {
  try {
    return typeof window !== 'undefined' ? window.localStorage : undefined;
  } catch {
    return undefined;
  }
}
