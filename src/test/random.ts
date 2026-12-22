/** Small seeded random generator (mulberry32), so random tests are repeatable. */
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** Integer in [min, max]. */
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(values: readonly T[]): T => values[Math.floor(next() * values.length)]!,
  };
}

/** Random integer targets in percent that add up to exactly 100. Some may be 0. */
export function randomTargets(random: ReturnType<typeof seededRandom>, count: number): number[] {
  const cuts = Array.from({ length: count - 1 }, () => random.int(0, 100)).sort((a, b) => a - b);
  const bounds = [0, ...cuts, 100];
  return bounds.slice(1).map((b, i) => b - bounds[i]!);
}
