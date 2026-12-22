import { formatShares, type CurrencyCode } from '../domain/currency';
import type { ExchangeRates } from '../domain/types';
import { NumberField } from './fields';
import { Section } from './ui';

interface Props {
  currencies: readonly CurrencyCode[];
  rates: ExchangeRates;
  baseCurrency: CurrencyCode;
  onChange: (currency: CurrencyCode, rate: number | undefined) => void;
}

/** One "1 EUR = [ ] HUF" row for each foreign currency the ETFs trade in. */
export function RatesSection({ currencies, rates, baseCurrency, onChange }: Props) {
  if (currencies.length === 0) return null;
  return (
    <Section
      title="Exchange rates"
      description={`How much one unit of each currency is worth in ${baseCurrency}. Enter the rate your broker uses.`}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {currencies.map((currency) => {
          const rate = rates[currency];
          const valid = rate !== undefined && Number.isFinite(rate) && rate > 0;
          return (
            <NumberField
              key={currency}
              label={`1 ${currency} =`}
              value={rate ?? Number.NaN}
              suffix={baseCurrency}
              placeholder="Rate"
              onChange={(value) => onChange(currency, Number.isNaN(value) ? undefined : value)}
              error={rate !== undefined && !valid ? 'Rate must be greater than zero.' : undefined}
              hint={
                valid
                  ? `1 ${baseCurrency} = ${formatShares(1 / rate, 6)} ${currency}`
                  : `Needed to convert ${currency} prices into ${baseCurrency}.`
              }
            />
          );
        })}
      </div>
    </Section>
  );
}
