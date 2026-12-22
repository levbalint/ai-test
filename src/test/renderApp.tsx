import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Dashboard } from '../components/Dashboard';
import { PortfolioProvider } from '../state/PortfolioProvider';
import type { KeyValueStorage } from '../storage/storage';

export function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

/** Renders the whole dashboard with in-memory storage and predictable ids. */
export function renderApp(storage: KeyValueStorage = memoryStorage()) {
  let next = 1;
  const user = userEvent.setup();
  const result = render(
    <PortfolioProvider storage={storage} createId={() => `id-${next++}`}>
      <Dashboard />
    </PortfolioProvider>,
  );
  return { user, storage, ...result };
}
