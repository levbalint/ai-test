import { useEffect, useMemo, useState } from 'react';
import { requiredCurrencies } from '../domain/fx';
import { analyzePortfolio } from '../domain/portfolio';
import { validatePortfolio } from '../domain/validation';
import { calculatePurchases } from '../engine';
import { usePortfolio } from '../state/usePortfolio';
import { EmptyState } from './EmptyState';
import { Footer } from './Footer';
import { Header } from './Header';
import { HoldingsSection } from './HoldingsSection';
import { InvestmentSection } from './InvestmentSection';
import { OverviewCards } from './OverviewCards';
import { RatesSection } from './RatesSection';
import { ResultsSection } from './ResultsSection';
import { useDebouncedValue } from './useDebouncedValue';
import { Notice } from './ui';

const loadMessages = {
  reset:
    'Your saved data could not be read, so the calculator started fresh. A backup copy was kept in this browser.',
  repaired: 'Some saved entries were invalid and have been removed. Please check your ETFs.',
} as const;

const CALCULATION_DELAY_MS = 300;

export function Dashboard() {
  const { state, actions, loadStatus, saveFailed } = usePortfolio();
  const { portfolio, investment } = state;
  const { holdings, baseCurrency } = portfolio;

  // After adding an ETF, move the keyboard focus to its ticker field.
  const [focusId, setFocusId] = useState<string | null>(null);
  useEffect(() => {
    if (focusId) document.getElementById(`holding-${focusId}-ticker`)?.focus();
  }, [focusId]);
  const addHolding = () => setFocusId(actions.addHolding());

  // The calculation waits until typing pauses, so large portfolios never freeze the inputs.
  const calculated = useDebouncedValue(state, CALCULATION_DELAY_MS);
  const result = useMemo(
    () => calculatePurchases(calculated.portfolio, calculated.investment),
    [calculated],
  );

  const analysis = useMemo(() => analyzePortfolio(portfolio), [portfolio]);
  const issues = useMemo(() => validatePortfolio(portfolio), [portfolio]);
  const currencies = useMemo(
    () => requiredCurrencies(holdings, baseCurrency),
    [holdings, baseCurrency],
  );

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <Header baseCurrency={baseCurrency} onBaseCurrencyChange={actions.setBaseCurrency} />

      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
        {(loadStatus === 'reset' || loadStatus === 'repaired') && (
          <Notice tone="warning">{loadMessages[loadStatus]}</Notice>
        )}
        {saveFailed && (
          <Notice tone="error">
            Your changes could not be saved in this browser (storage may be full or disabled). They
            will be lost when you close the page.
          </Notice>
        )}

        {holdings.length === 0 ? (
          <EmptyState onAdd={addHolding} onLoadExample={actions.loadExample} />
        ) : (
          <>
            <OverviewCards analysis={analysis} baseCurrency={baseCurrency} />
            <HoldingsSection
              holdings={holdings}
              analysis={analysis}
              issues={issues}
              baseCurrency={baseCurrency}
              onAdd={addHolding}
              onChange={actions.updateHolding}
              onRemove={actions.removeHolding}
            />
            <RatesSection
              currencies={currencies}
              rates={portfolio.rates}
              baseCurrency={baseCurrency}
              onChange={actions.setRate}
            />
            <InvestmentSection
              amount={investment}
              baseCurrency={baseCurrency}
              onChange={actions.setInvestment}
            />
            <ResultsSection
              result={result}
              holdings={calculated.portfolio.holdings}
              baseCurrency={calculated.portfolio.baseCurrency}
              updating={calculated !== state}
            />
          </>
        )}
      </main>

      <Footer canReset={holdings.length > 0 || investment !== 0} onReset={actions.reset} />
    </div>
  );
}
