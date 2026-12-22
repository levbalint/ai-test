import { act, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from '../storage/storage';
import { PortfolioProvider } from './PortfolioProvider';
import type { PortfolioContextValue } from './portfolioContext';
import { usePortfolio } from './usePortfolio';

function memoryStorage(): KeyValueStorage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

/** Renders the tickers and hands the context to the test. */
function Probe({ onValue }: { onValue?: (value: PortfolioContextValue) => void }) {
  const value = usePortfolio();
  useEffect(() => {
    onValue?.(value);
  });
  return <p>{value.state.portfolio.holdings.map((h) => h.ticker).join(',')}</p>;
}

let context!: PortfolioContextValue;
const mount = (storage: KeyValueStorage) =>
  render(
    <PortfolioProvider storage={storage} createId={() => 'new-id'}>
      <Probe onValue={(value) => (context = value)} />
    </PortfolioProvider>,
  );

describe('PortfolioProvider', () => {
  it('saves changes automatically and restores them on the next visit', () => {
    const storage = memoryStorage();
    const first = mount(storage);
    expect(context.loadStatus).toBe('empty');

    act(() => {
      const id = context.actions.addHolding();
      context.actions.updateHolding(id, { ticker: 'VUAA' });
    });
    expect(screen.getByText('VUAA')).toBeInTheDocument();
    first.unmount();

    mount(storage);
    expect(context.loadStatus).toBe('loaded');
    expect(context.state.portfolio.holdings[0]).toMatchObject({ id: 'new-id', ticker: 'VUAA' });
  });

  it('reports when saving fails', () => {
    const broken: KeyValueStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('disabled');
      },
      removeItem: () => {},
    };
    mount(broken);
    expect(context.saveFailed).toBe(true);
  });

  it('throws a clear error outside the provider', () => {
    const quiet = console.error;
    console.error = () => {};
    try {
      expect(() => render(<Probe />)).toThrow(
        'usePortfolio must be used inside <PortfolioProvider>',
      );
    } finally {
      console.error = quiet;
    }
  });
});
