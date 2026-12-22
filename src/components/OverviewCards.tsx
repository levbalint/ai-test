import { formatMoney, formatPercent, type CurrencyCode } from '../domain/currency';
import type { PortfolioAnalysis } from '../domain/portfolio';
import { TARGET_SUM_TOLERANCE } from '../domain/validation';

interface Props {
  analysis: PortfolioAnalysis;
  baseCurrency: CurrencyCode;
}

function Card({
  label,
  value,
  detail,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  detail?: string;
  tone?: 'neutral' | 'good' | 'bad';
}) {
  const valueColor =
    tone === 'good' ? 'text-emerald-700' : tone === 'bad' ? 'text-red-700' : 'text-slate-900';
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className={`mt-1 text-xl font-semibold tabular-nums ${valueColor}`}>{value}</dd>
      {detail && <dd className="mt-1 text-xs text-slate-500">{detail}</dd>}
    </div>
  );
}

export function OverviewCards({ analysis, baseCurrency }: Props) {
  const targetsOk = Math.abs(analysis.targetSum - 100) <= TARGET_SUM_TOLERANCE + 1e-9;
  const largest = analysis.holdings
    .filter((h) => h.deviation !== null)
    .reduce<(typeof analysis.holdings)[number] | null>(
      (max, h) => (max === null || Math.abs(h.deviation!) > Math.abs(max.deviation!) ? h : max),
      null,
    );

  return (
    <dl aria-label="Portfolio overview" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Card
        label="Total value"
        value={formatMoney(analysis.totalInBase, baseCurrency)}
        detail={analysis.complete ? undefined : 'Some exchange rates are missing'}
      />
      <Card label="ETFs" value={String(analysis.holdings.length)} />
      <Card
        label="Targets"
        value={`${formatPercent(analysis.targetSum)} ${targetsOk ? '✓' : '✗'}`}
        detail={targetsOk ? 'Adds up to 100%' : 'Must add up to 100%'}
        tone={targetsOk ? 'good' : 'bad'}
      />
      <Card
        label="Largest gap"
        value={
          largest ? `${largest.deviation! > 0 ? '+' : ''}${formatPercent(largest.deviation!)}` : '–'
        }
        detail={largest ? `${largest.ticker || 'Unnamed'} vs. target` : undefined}
      />
    </dl>
  );
}
