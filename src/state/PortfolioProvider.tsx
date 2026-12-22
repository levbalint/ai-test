import {
  useEffect,
  useMemo,
  useReducer,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { browserStorage, loadState, saveState, type KeyValueStorage } from '../storage/storage';
import { appReducer } from './appState';
import { createExampleState } from './example';
import { PortfolioContext, type PortfolioActions } from './portfolioContext';

interface Props {
  children: ReactNode;
  /** Defaults to the browser's localStorage; tests pass a fake. */
  storage?: KeyValueStorage;
  /** Creates ids for new holdings. Defaults to crypto.randomUUID. */
  createId?: () => string;
}

/** Remembers whether the last automatic save failed, and tells React when that changes. */
function createSaveStatus() {
  let failed = false;
  const listeners = new Set<() => void>();
  return {
    get: () => failed,
    set: (value: boolean) => {
      if (value === failed) return;
      failed = value;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Holds the app state, loads it at startup and saves every change automatically. */
export function PortfolioProvider({ children, storage, createId }: Props) {
  const [store] = useState(() => storage ?? browserStorage());
  const [initial] = useState(() => loadState(store));
  const [state, dispatch] = useReducer(appReducer, initial.state);
  const [saveStatus] = useState(createSaveStatus);
  const saveFailed = useSyncExternalStore(saveStatus.subscribe, saveStatus.get);

  useEffect(() => {
    saveStatus.set(!saveState(store, state));
  }, [store, state, saveStatus]);

  const actions = useMemo<PortfolioActions>(() => {
    const newId = createId ?? (() => crypto.randomUUID());
    return {
      addHolding: () => {
        const id = newId();
        dispatch({ type: 'holdingAdded', id });
        return id;
      },
      updateHolding: (id, changes) => dispatch({ type: 'holdingUpdated', id, changes }),
      removeHolding: (id) => dispatch({ type: 'holdingRemoved', id }),
      setBaseCurrency: (currency) => dispatch({ type: 'baseCurrencyChanged', currency }),
      setRate: (currency, rate) => dispatch({ type: 'rateChanged', currency, rate }),
      setInvestment: (amount) => dispatch({ type: 'investmentChanged', amount }),
      loadExample: () => dispatch({ type: 'stateReplaced', state: createExampleState() }),
      reset: () => dispatch({ type: 'reset' }),
    };
  }, [createId]);

  const value = useMemo(
    () => ({ state, actions, loadStatus: initial.status, saveFailed }),
    [state, actions, initial.status, saveFailed],
  );

  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
}
