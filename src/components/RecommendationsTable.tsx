import { formatMoney, formatPercent, formatShares, type CurrencyCode } from '../domain/currency';
import type { Holding } from '../domain/types';
import type { HoldingRecommendation } from '../engine';

interface Props {
  rows: readonly HoldingRecommendation[];
  holdings: readonly Holding[];
  baseCurrency: CurrencyCode;
}

const percentOrDash = (value: number | null) => (value === null ? '–' : formatPercent(value));

/** What to buy, per ETF. Also serves as the table view of the charts. */
export function RecommendationsTable({ rows, holdings, baseCurrency }: Props) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Recommended purchases per ETF</caption>
        <thead>
          <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
            <th scope="col" className="py-2 pr-3">
              ETF
            </th>
            <th scope="col" className="py-2 pr-3 text-right">
              Buy
            </th>
            <th scope="col" className="py-2 pr-3 text-right">
              Cost
            </th>
            {/* "Now" and "Target" are hidden on phones; the chart below shows them. */}
            <th scope="col" className="hidden py-2 pr-3 text-right sm:table-cell">
              Now
            </th>
            <th scope="col" className="hidden py-2 pr-3 text-right sm:table-cell">
              Target
            </th>
            <th scope="col" className="py-2 text-right">
              After
            </th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {rows.map((row, i) => {
            const holding = holdings[i];
            const decimals = holding?.fractional ? holding.fractionalDecimals : 0;
            const buys = row.sharesToBuy > 0;
            const foreign = holding !== undefined && holding.currency !== baseCurrency;
            return (
              <tr key={row.id} className="border-b border-slate-100 last:border-0">
                <th scope="row" className="py-3 pr-3 text-left font-medium text-slate-900">
                  {row.ticker || `ETF ${i + 1}`}
                </th>
                <td className="py-3 pr-3 text-right">
                  {buys ? (
                    <span className="font-semibold text-slate-900">
                      {formatShares(row.sharesToBuy, decimals)}{' '}
                      {row.sharesToBuy === 1 ? 'share' : 'shares'}
                    </span>
                  ) : (
                    <span className="text-slate-400">Nothing</span>
                  )}
                </td>
                <td className="py-3 pr-3 text-right">
                  {buys ? (
                    <>
                      <div className="text-slate-900">
                        {formatMoney(row.costInBase, baseCurrency)}
                      </div>
                      {foreign && (
                        <div className="text-xs text-slate-500">
                          {formatMoney(row.costInTrading, holding.currency)}
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="text-slate-400">–</span>
                  )}
                </td>
                <td className="hidden py-3 pr-3 text-right text-slate-600 sm:table-cell">
                  {percentOrDash(row.percentBefore)}
                </td>
                <td className="hidden py-3 pr-3 text-right text-slate-600 sm:table-cell">
                  {formatPercent(row.targetPercent)}
                </td>
                <td className="py-3 text-right font-medium text-slate-900">
                  {percentOrDash(row.percentAfter)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
