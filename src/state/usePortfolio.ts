import { useContext } from 'react';
import { PortfolioContext, type PortfolioContextValue } from './portfolioContext';

/** Access the app state and actions. Must be used inside <PortfolioProvider>. */
export function usePortfolio(): PortfolioContextValue {
  const value = useContext(PortfolioContext);
  if (!value) throw new Error('usePortfolio must be used inside <PortfolioProvider>');
  return value;
}
