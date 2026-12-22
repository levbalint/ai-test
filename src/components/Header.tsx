import { CURRENCIES, CURRENCY_CODES, type CurrencyCode } from '../domain/currency';
import { SelectField } from './fields';

const currencyOptions = CURRENCY_CODES.map((code) => ({
  value: code,
  label: `${code} – ${CURRENCIES[code].name}`,
}));

interface Props {
  baseCurrency: CurrencyCode;
  onBaseCurrencyChange: (currency: CurrencyCode) => void;
}

export function Header({ baseCurrency, onBaseCurrencyChange }: Props) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4 px-4 py-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">ETF Portfolio Calculator</h1>
          <p className="text-sm text-slate-600">
            Split new money across your ETFs to keep your target allocation.
          </p>
        </div>
        <div className="w-56">
          <SelectField
            label="Base currency"
            value={baseCurrency}
            options={currencyOptions}
            onChange={onBaseCurrencyChange}
          />
        </div>
      </div>
    </header>
  );
}
