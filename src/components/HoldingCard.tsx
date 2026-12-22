import { useState } from 'react';
import { CURRENCY_CODES, formatMoney, formatPercent, type CurrencyCode } from '../domain/currency';
import type { HoldingAnalysis } from '../domain/portfolio';
import type { Holding } from '../domain/types';
import { MAX_FRACTIONAL_DECIMALS, type ValidationIssue } from '../domain/validation';
import type { HoldingChanges } from '../state/appState';
import { CheckboxField, NumberField, SelectField, TextField } from './fields';
import { Button } from './ui';

const currencyOptions = CURRENCY_CODES.map((code) => ({ value: code, label: code }));

const decimalOptions = Array.from({ length: MAX_FRACTIONAL_DECIMALS }, (_, i) => {
  const decimals = i + 1;
  return { value: String(decimals), label: `${(10 ** -decimals).toFixed(decimals)} shares` };
});

interface Props {
  holding: Holding;
  index: number;
  analysis: HoldingAnalysis | undefined;
  issues: readonly ValidationIssue[];
  baseCurrency: CurrencyCode;
  onChange: (changes: HoldingChanges) => void;
  onRemove: () => void;
}

type FieldName = keyof Holding;

/** One ETF: editable fields plus its calculated value and current share of the portfolio. */
export function HoldingCard({
  holding,
  index,
  analysis,
  issues,
  baseCurrency,
  onChange,
  onRemove,
}: Props) {
  // Errors appear once a field has been left, so a new, blank ETF is not covered in red.
  const [touched, setTouched] = useState<ReadonlySet<FieldName>>(new Set());
  const touch = (field: FieldName) => () =>
    setTouched((prev) => (prev.has(field) ? prev : new Set(prev).add(field)));
  const errorFor = (field: FieldName) =>
    touched.has(field)
      ? issues.find((i) => i.field === field && i.severity === 'error')?.message
      : undefined;
  const warnings = issues.filter((i) => i.severity === 'warning');

  const name = holding.ticker.trim() || `ETF ${index + 1}`;
  const idPrefix = `holding-${holding.id}`;

  return (
    <article aria-label={name} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <TextField
          id={`${idPrefix}-ticker`}
          label="Ticker"
          value={holding.ticker}
          placeholder="e.g. VUAA"
          onChange={(ticker) => onChange({ ticker: ticker.toUpperCase() })}
          onBlur={touch('ticker')}
          error={errorFor('ticker')}
        />
        <div className="col-span-2 sm:col-span-1">
          <TextField
            label="Name (optional)"
            value={holding.name}
            onChange={(value) => onChange({ name: value })}
          />
        </div>
        <NumberField
          label="Shares owned"
          value={holding.shares}
          onChange={(shares) => onChange({ shares })}
          onBlur={touch('shares')}
          error={errorFor('shares')}
        />
        <NumberField
          label="Price per share"
          value={holding.price}
          suffix={holding.currency}
          onChange={(price) => onChange({ price })}
          onBlur={touch('price')}
          error={errorFor('price')}
        />
        <SelectField
          label="Currency"
          value={holding.currency}
          options={currencyOptions}
          onChange={(currency) => onChange({ currency })}
        />
        <NumberField
          label="Target"
          value={holding.targetPercent}
          suffix="%"
          onChange={(targetPercent) => onChange({ targetPercent })}
          onBlur={touch('targetPercent')}
          error={errorFor('targetPercent')}
        />
        <CheckboxField
          label="Fractional shares"
          checked={holding.fractional}
          onChange={(fractional) => onChange({ fractional })}
          hint={holding.fractional ? undefined : 'Whole shares only'}
        />
        {holding.fractional && (
          <SelectField
            label="Smallest purchase"
            value={String(holding.fractionalDecimals)}
            options={decimalOptions}
            onChange={(value) => onChange({ fractionalDecimals: Number(value) })}
          />
        )}
      </div>

      {warnings.map((warning) => (
        <p key={warning.code} className="mt-3 text-xs text-amber-800">
          ⚠ {warning.message}
        </p>
      ))}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 text-sm">
        <dl className="flex flex-wrap gap-x-6 gap-y-1">
          <div className="flex gap-1">
            <dt className="text-slate-500">Value:</dt>
            <dd className="font-medium tabular-nums text-slate-900">
              {analysis?.valueInBase != null
                ? formatMoney(analysis.valueInBase, baseCurrency)
                : '–'}
            </dd>
          </div>
          <div className="flex gap-1">
            <dt className="text-slate-500">Current:</dt>
            <dd className="font-medium tabular-nums text-slate-900">
              {analysis?.currentPercent != null ? formatPercent(analysis.currentPercent) : '–'}
            </dd>
          </div>
          <div className="flex gap-1">
            <dt className="text-slate-500">Gap:</dt>
            <dd className="font-medium tabular-nums text-slate-900">
              {analysis?.deviation != null
                ? `${analysis.deviation > 0 ? '+' : ''}${formatPercent(analysis.deviation)}`
                : '–'}
            </dd>
          </div>
        </dl>
        <Button variant="ghost" onClick={onRemove} aria-label={`Remove ${name}`}>
          Remove
        </Button>
      </div>
    </article>
  );
}
