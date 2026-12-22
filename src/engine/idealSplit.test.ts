import { describe, expect, it } from 'vitest';
import { idealSplit } from './idealSplit';

const all = (n: number) => Array.from({ length: n }, () => true);
const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);

describe('idealSplit', () => {
  it('reaches the targets exactly when the budget allows it (requirements example)', () => {
    const amounts = idealSplit([780_000, 850_000, 370_000], [0.4, 0.4, 0.2], all(3), 200_000);
    expect(amounts[0]).toBeCloseTo(100_000, 6);
    expect(amounts[1]).toBeCloseTo(30_000, 6);
    expect(amounts[2]).toBeCloseTo(70_000, 6);
  });

  it('gives nothing to an overweight holding and equalizes the gaps of the rest', () => {
    // A is far above target. B and C share the money and end with the same gap.
    const values = [800, 100, 100];
    const amounts = idealSplit(values, [0.2, 0.4, 0.4], all(3), 100);
    expect(amounts[0]).toBe(0);
    expect(amounts[1]).toBeCloseTo(50, 9);
    expect(amounts[2]).toBeCloseTo(50, 9);
  });

  it('spends the whole budget on the most underweight holdings first', () => {
    // Total after = 1010. B is 20 points under target, C only 0.3; a small budget goes only to B.
    const amounts = idealSplit([500, 200, 300], [0.3, 0.4, 0.3], all(3), 10);
    expect(amounts[1]).toBeCloseTo(10, 9);
    expect(amounts[0]).toBe(0);
    expect(amounts[2]).toBe(0);
  });

  it('always adds up to the budget and never goes negative', () => {
    const amounts = idealSplit([0, 5000, 20, 999], [0.25, 0.25, 0.25, 0.25], all(4), 1234.56);
    expect(sum(amounts)).toBeCloseTo(1234.56, 6);
    expect(amounts.every((a) => a >= 0)).toBe(true);
  });

  it('works for an empty portfolio', () => {
    const amounts = idealSplit([0, 0], [0.7, 0.3], all(2), 1000);
    expect(amounts[0]).toBeCloseTo(700, 9);
    expect(amounts[1]).toBeCloseTo(300, 9);
  });

  it('skips holdings that are not eligible', () => {
    const amounts = idealSplit([0, 0], [0.5, 0.5], [true, false], 100);
    expect(amounts).toEqual([100, 0]);
  });

  it('returns zeros for a zero budget or no eligible holdings', () => {
    expect(idealSplit([1, 2], [0.5, 0.5], all(2), 0)).toEqual([0, 0]);
    expect(idealSplit([1, 2], [0.5, 0.5], [false, false], 100)).toEqual([0, 0]);
  });
});
