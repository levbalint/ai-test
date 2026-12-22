import type { HoldingRecommendation } from '../engine';
import { AllocationChart, GapChart } from './AllocationCharts';

/** Both result charts. Loaded on demand, so the chart library doesn't delay the first page load. */
export default function ResultsCharts({ rows }: { rows: readonly HoldingRecommendation[] }) {
  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-2">
      <AllocationChart rows={rows} />
      <GapChart rows={rows} />
    </div>
  );
}
