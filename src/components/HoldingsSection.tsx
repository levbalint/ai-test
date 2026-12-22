import type { CurrencyCode } from '../domain/currency';
import type { PortfolioAnalysis } from '../domain/portfolio';
import type { Holding } from '../domain/types';
import type { ValidationIssue } from '../domain/validation';
import type { HoldingChanges } from '../state/appState';
import { HoldingCard } from './HoldingCard';
import { Button, Notice, Section } from './ui';

interface Props {
  holdings: Holding[];
  analysis: PortfolioAnalysis;
  issues: readonly ValidationIssue[];
  baseCurrency: CurrencyCode;
  onAdd: () => void;
  onChange: (id: string, changes: HoldingChanges) => void;
  onRemove: (id: string) => void;
}

export function HoldingsSection({
  holdings,
  analysis,
  issues,
  baseCurrency,
  onAdd,
  onChange,
  onRemove,
}: Props) {
  const targetSumIssue = issues.find((i) => i.code === 'TARGET_SUM');

  return (
    <Section
      title="Your ETFs"
      description="What you own now and the share of the portfolio you want each ETF to have."
      actions={
        <Button variant="primary" onClick={onAdd}>
          Add ETF
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        {holdings.map((holding, index) => (
          <HoldingCard
            key={holding.id}
            holding={holding}
            index={index}
            analysis={analysis.holdings[index]}
            issues={issues.filter((i) => i.holdingId === holding.id)}
            baseCurrency={baseCurrency}
            onChange={(changes) => onChange(holding.id, changes)}
            onRemove={() => onRemove(holding.id)}
          />
        ))}
        {targetSumIssue && <Notice tone="warning">{targetSumIssue.message}</Notice>}
      </div>
    </Section>
  );
}
