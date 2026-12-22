import type { CurrencyCode } from '../domain/currency';
import { rebaseRates } from '../domain/fx';
import type { Holding, Portfolio } from '../domain/types';

/** Everything the app remembers between visits. */
export interface AppState {
  portfolio: Portfolio;
  /** New money to invest, in the base currency. */
  investment: number;
}

export const DEFAULT_FRACTIONAL_DECIMALS = 3;

export function createInitialState(baseCurrency: CurrencyCode = 'HUF'): AppState {
  return { portfolio: { baseCurrency, holdings: [], rates: {} }, investment: 0 };
}

/** A blank holding, ready for the user to fill in. Trades in the base currency by default. */
export function createHolding(id: string, currency: CurrencyCode): Holding {
  return {
    id,
    ticker: '',
    name: '',
    shares: 0,
    price: 0,
    currency,
    targetPercent: 0,
    fractional: false,
    fractionalDecimals: DEFAULT_FRACTIONAL_DECIMALS,
  };
}

export type HoldingChanges = Partial<Omit<Holding, 'id'>>;

export type Action =
  | { type: 'holdingAdded'; id: string }
  | { type: 'holdingUpdated'; id: string; changes: HoldingChanges }
  | { type: 'holdingRemoved'; id: string }
  | { type: 'baseCurrencyChanged'; currency: CurrencyCode }
  | { type: 'rateChanged'; currency: CurrencyCode; rate: number | undefined }
  | { type: 'investmentChanged'; amount: number }
  | { type: 'stateReplaced'; state: AppState }
  | { type: 'reset' };

function withPortfolio(state: AppState, portfolio: Partial<Portfolio>): AppState {
  return { ...state, portfolio: { ...state.portfolio, ...portfolio } };
}

export function appReducer(state: AppState, action: Action): AppState {
  const { portfolio } = state;
  switch (action.type) {
    case 'holdingAdded':
      return withPortfolio(state, {
        holdings: [...portfolio.holdings, createHolding(action.id, portfolio.baseCurrency)],
      });

    case 'holdingUpdated':
      return withPortfolio(state, {
        holdings: portfolio.holdings.map((h) =>
          h.id === action.id ? { ...h, ...action.changes, id: h.id } : h,
        ),
      });

    case 'holdingRemoved':
      return withPortfolio(state, {
        holdings: portfolio.holdings.filter((h) => h.id !== action.id),
      });

    case 'baseCurrencyChanged': {
      if (action.currency === portfolio.baseCurrency) return state;
      return withPortfolio(state, {
        baseCurrency: action.currency,
        rates: rebaseRates(portfolio.rates, portfolio.baseCurrency, action.currency),
      });
    }

    case 'rateChanged': {
      const rates = { ...portfolio.rates };
      if (action.rate === undefined) delete rates[action.currency];
      else rates[action.currency] = action.rate;
      return withPortfolio(state, { rates });
    }

    case 'investmentChanged':
      return { ...state, investment: action.amount };

    case 'stateReplaced':
      return action.state;

    case 'reset':
      return createInitialState(portfolio.baseCurrency);
  }
}
