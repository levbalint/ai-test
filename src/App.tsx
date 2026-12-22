import { Dashboard } from './components/Dashboard';
import { PortfolioProvider } from './state/PortfolioProvider';

export default function App() {
  return (
    <PortfolioProvider>
      <Dashboard />
    </PortfolioProvider>
  );
}
