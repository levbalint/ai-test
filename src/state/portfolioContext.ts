import { createContext } from 'react';
import type { CurrencyCode } from '../domain/currency';
import type { LoadStatus } from '../storage/storage';
import type { AppState, HoldingChanges } from './appState';

export interface PortfolioActions {
  /** Adds a blank holding and returns its id (e.g. to focus its first field). */
  addHolding: () => string;
  updateHolding: (id: string, changes: HoldingChanges) => void;
  removeHolding: (id: string) => void;
  /** Changes the base currency; exchange rates are converted via cross rates. */
  setBaseCurrency: (currency: CurrencyCode) => void;
  /** Sets "1 currency = rate base currency"; undefined clears it. */
  setRate: (currency: CurrencyCode, rate: number | undefined) => void;
  setInvestment: (amount: number) => void;
  loadExample: () => void;
  /** Clears everything. Ask the user to confirm before calling this. */
  reset: () => void;
}

export interface PortfolioContextValue {
  state: AppState;
  actions: PortfolioActions;
  /** What happened when saved data was loaded at startup. */
  loadStatus: LoadStatus;
  /** True when the last automatic save failed (e.g. storage full or disabled). */
  saveFailed: boolean;
}

export const PortfolioContext = createContext<PortfolioContextValue | null>(null);
