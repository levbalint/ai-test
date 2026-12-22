import type { CurrencyCode } from '../domain/currency';
import { validateInvestment } from '../domain/validation';
import { NumberField } from './fields';
import { Section } from './ui';

interface Props {
  amount: number;
  baseCurrency: CurrencyCode;
  onChange: (amount: number) => void;
}

export function InvestmentSection({ amount, baseCurrency, onChange }: Props) {
  const error = validateInvestment(amount)[0]?.message;
  return (
    <Section title="New investment" description="The money you want to add to the portfolio now.">
      <div className="max-w-xs">
        <NumberField
          label="Amount to invest"
          value={amount}
          suffix={baseCurrency}
          onChange={onChange}
          error={error}
        />
      </div>
    </Section>
  );
}
