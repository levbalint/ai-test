import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Rectangle,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
  type LabelProps,
} from 'recharts';
import type { HoldingRecommendation } from '../engine';
import { chartColors, chartFont } from './chartTheme';

const pct = (value: number) => `${value.toFixed(1)}%`;
const points = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(2)} pts`;

const tooltipStyle = {
  contentStyle: {
    borderRadius: 8,
    border: '1px solid rgba(11,11,11,0.10)',
    fontSize: 12,
    color: chartColors.text,
  },
  cursor: { fill: 'rgba(11,11,11,0.04)' },
} as const;

/** Legend in plain HTML: a colored swatch beside text in the normal ink, never colored text. */
function Legend({ items }: { items: readonly { label: string; color: string }[] }) {
  return (
    <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block size-2.5 rounded-sm"
            style={{ background: item.color }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** Round ticks from 0 to the next multiple of 10 above the largest value. */
function percentTicks(max: number): number[] {
  const top = Math.max(10, Math.ceil(max / 10) * 10);
  const step = top <= 50 ? 10 : 20;
  const ticks: number[] = [];
  for (let t = 0; t <= top; t += step) ticks.push(t);
  if (ticks[ticks.length - 1] !== top) ticks.push(top);
  return ticks;
}

/** A symmetric, round axis limit for gaps: 0.5, 1, 2, 5, 10, 20 … points. */
function gapLimit(extent: number): number {
  for (const limit of [0.5, 1, 2, 5, 10, 20, 50, 100]) {
    if (extent * 1.15 <= limit) return limit;
  }
  return 100;
}

interface Props {
  rows: readonly HoldingRecommendation[];
}

/** Current, target and after-purchase allocation per ETF, as horizontal grouped bars. */
export function AllocationChart({ rows }: Props) {
  const data = rows.map((row) => ({
    ticker: row.ticker || '—',
    current: row.percentBefore ?? 0,
    target: row.targetPercent,
    after: row.percentAfter ?? 0,
  }));
  const max = Math.max(0, ...data.flatMap((d) => [d.current, d.target, d.after]));
  const ticks = percentTicks(max);
  const height = 32 + data.length * 52;

  return (
    <figure>
      <figcaption className="mb-2 text-sm font-medium text-slate-700">
        Allocation per ETF
      </figcaption>
      <Legend
        items={[
          { label: 'Now', color: chartColors.current },
          { label: 'Target', color: chartColors.target },
          { label: 'After buying', color: chartColors.after },
        ]}
      />
      <ResponsiveContainer width="100%" height={height}>
        <BarChart
          data={data}
          layout="vertical"
          barGap={2}
          barCategoryGap={10}
          margin={{ left: 4, right: 16 }}
        >
          <CartesianGrid horizontal={false} stroke={chartColors.grid} />
          <XAxis
            type="number"
            domain={[0, ticks[ticks.length - 1]!]}
            ticks={ticks}
            tickFormatter={(v: number) => `${v}%`}
            tick={chartFont}
            axisLine={{ stroke: chartColors.axis }}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="ticker"
            width={56}
            tick={{ ...chartFont, fill: chartColors.text }}
            axisLine={{ stroke: chartColors.axis }}
            tickLine={false}
          />
          <Tooltip formatter={(value) => pct(Number(value))} {...tooltipStyle} />
          <Bar
            dataKey="current"
            name="Now"
            fill={chartColors.current}
            barSize={10}
            radius={[0, 4, 4, 0]}
          />
          <Bar
            dataKey="target"
            name="Target"
            fill={chartColors.target}
            barSize={10}
            radius={[0, 4, 4, 0]}
          />
          <Bar
            dataKey="after"
            name="After buying"
            fill={chartColors.after}
            barSize={10}
            radius={[0, 4, 4, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}

/** Rounds only the data end of each bar: right for positive values, left for negative. */
function GapBar(props: BarShapeProps) {
  const value = Number((props.payload as { gap?: number } | undefined)?.gap ?? 0);
  return (
    <Rectangle
      {...props}
      fill={value > 0 ? chartColors.over : chartColors.under}
      radius={value > 0 ? [0, 4, 4, 0] : [4, 0, 0, 4]}
    />
  );
}

/** Value at the bar's tip: right of positive bars, left of negative ones. */
function GapLabel(props: LabelProps) {
  const value = Number(props.value ?? 0);
  const x = Number(props.x ?? 0);
  const y = Number(props.y ?? 0);
  const width = Number(props.width ?? 0);
  const height = Number(props.height ?? 0);
  // For negative values Recharts may report a negative width; use the bar's far edge either way.
  const left = Math.min(x, x + width);
  const right = Math.max(x, x + width);
  const positive = value > 0;
  return (
    <text
      x={positive ? right + 6 : left - 6}
      y={y + height / 2}
      dy="0.35em"
      textAnchor={positive ? 'start' : 'end'}
      fontSize={12}
      fill={chartColors.text}
    >
      {points(value)}
    </text>
  );
}

/** Gap from target after buying, in percentage points: blue below target, red above. */
export function GapChart({ rows }: Props) {
  const data = rows
    .filter((row) => row.deviationAfter !== null)
    .map((row) => ({ ticker: row.ticker || '—', gap: row.deviationAfter! }));
  const limit = gapLimit(Math.max(0, ...data.map((d) => Math.abs(d.gap))));
  const height = 32 + data.length * 36;

  return (
    <figure>
      <figcaption className="mb-2 text-sm font-medium text-slate-700">
        Gap from target after buying
      </figcaption>
      <Legend
        items={[
          { label: 'Below target', color: chartColors.under },
          { label: 'Above target', color: chartColors.over },
        ]}
      />
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout="vertical" margin={{ left: 4, right: 16 }}>
          <CartesianGrid horizontal={false} stroke={chartColors.grid} />
          <XAxis
            type="number"
            domain={[-limit, limit]}
            ticks={[-limit, -limit / 2, 0, limit / 2, limit]}
            tickFormatter={(v: number) => `${v > 0 ? '+' : ''}${v}`}
            tick={chartFont}
            axisLine={{ stroke: chartColors.axis }}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="ticker"
            width={56}
            tick={{ ...chartFont, fill: chartColors.text }}
            axisLine={false}
            tickLine={false}
          />
          <ReferenceLine x={0} stroke={chartColors.axis} />
          <Tooltip formatter={(value) => [points(Number(value)), 'Gap']} {...tooltipStyle} />
          <Bar dataKey="gap" name="Gap" barSize={12} shape={GapBar}>
            <LabelList dataKey="gap" content={GapLabel} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <p className="mt-1 text-xs text-slate-500">In percentage points.</p>
    </figure>
  );
}
