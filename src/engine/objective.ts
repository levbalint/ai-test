import { purchaseValue, type EngineItem } from './model';

/** Scores closer than this are treated as equal, so the leftover-cash tie-break applies. */
export const SCORE_EPSILON = 1e-12;

/**
 * Deviation score D = Σ (w_i − t_i)², where w_i is the weight of holding i after buying
 * (as a fraction of total ETF value) and t_i its target. Lower is better; 0 is exact.
 * When the portfolio is worth nothing, every weight counts as 0.
 */
export function deviationScore(items: readonly EngineItem[], steps: readonly number[]): number {
  return scoreOfValues(
    items.map((item, i) => item.value + purchaseValue(item, steps[i]!)),
    items.map((item) => item.target),
  );
}

/** The same score for given values after buying (used for continuous lower bounds too). */
export function scoreOfValues(values: readonly number[], targets: readonly number[]): number {
  const total = values.reduce((sum, v) => sum + v, 0);
  let score = 0;
  for (let i = 0; i < values.length; i++) {
    const weight = total > 0 ? values[i]! / total : 0;
    const gap = weight - targets[i]!;
    score += gap * gap;
  }
  return score;
}

export interface Candidate {
  steps: number[];
  costMinor: number;
  score: number;
}

/** True when `a` beats `b`: a lower score, or an equal score with less cash left over. */
export function isBetter(a: Candidate, b: Candidate): boolean {
  if (a.score < b.score - SCORE_EPSILON) return true;
  if (a.score > b.score + SCORE_EPSILON) return false;
  return a.costMinor > b.costMinor;
}
