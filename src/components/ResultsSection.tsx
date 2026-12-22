import { lazy, Suspense } from 'react';
import { formatMoney, formatPercent, type CurrencyCode } from '../domain/currency';
import type { Holding } from '../domain/types';
import type { CalculationResult } from '../engine';
import { RecommendationsTable } from './RecommendationsTable';
import { Notice, Section } from './ui';

const ResultsCharts = lazy(() => import('./ResultsCharts'));

interface Props {
  result: CalculationResult;
  holdings: readonly Holding[];
  baseCurrency: CurrencyCode;
  /** True while the inputs changed and the result has not caught up yet. */
  updating: boolean;
}

function StatTile({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-xl font-semibold text-slate-900">{value}</dd>
      {detail && <dd className="mt-1 text-xs text-slate-500">{detail}</dd>}
    </div>
  );
}

export function ResultsSection({ result, holdings, baseCurrency, updating }: Props) {
  const status = updating ? (
    <span role="status" className="text-xs text-slate-500">
      Updating…
    </span>
  ) : undefined;

  if (!result.ok) {
    const errors = result.issues.filter((issue) => issue.severity === 'error');
    return (
      <Section
        title="Recommended purchases"
        description="Fix these first to see what to buy:"
        actions={status}
      >
        <ul className="list-disc space-y-1 pl-5 text-sm text-red-800">
          {errors.map((issue, i) => (
            <li key={`${issue.code}-${issue.holdingId ?? ''}-${i}`}>{issue.message}</li>
          ))}
        </ul>
      </Section>
    );
  }

  const rec = result.recommendation;
  if (rec.budget === 0) {
    return (
      <Section title="Recommended purchases" actions={status}>
        <p className="text-sm text-slate-600">{rec.notes[0]}</p>
      </Section>
    );
  }

  return (
    <Section
      title="Recommended purchases"
      description="Buy these to get as close to your targets as possible, without selling."
      actions={status}
    >
      <div className={updating ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
        <dl aria-label="Purchase summary" className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile
            label="Total to invest"
            value={formatMoney(rec.totalInvested, baseCurrency)}
            detail={`of ${formatMoney(rec.budget, baseCurrency)}`}
          />
          <StatTile
            label="Cash left over"
            value={formatMoney(rec.leftoverCash, baseCurrency)}
            detail="Too little to buy one more step of any ETF"
          />
          <StatTile
            label="Portfolio value after"
            value={formatMoney(rec.valueAfter, baseCurrency)}
            detail={`Largest gap from target: ${formatPercent(rec.maxDeviationAfter)}`}
          />
        </dl>

        <RecommendationsTable rows={rec.holdings} holdings={holdings} baseCurrency={baseCurrency} />

        {rec.notes.length > 0 && (
          <div className="mt-4 flex flex-col gap-2">
            {rec.notes.map((note) => (
              <Notice key={note} tone="info">
                {note}
              </Notice>
            ))}
          </div>
        )}

        <Suspense fallback={<p className="mt-8 text-sm text-slate-500">Loading charts…</p>}>
          <ResultsCharts rows={rec.holdings} />
        </Suspense>
      </div>
    </Section>
  );
}
