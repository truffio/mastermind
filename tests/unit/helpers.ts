import type { Rng } from '../../src/engine/generator';
import type { PuzzleConfig } from '../../src/engine/types';

/** Deterministic mulberry32 generator. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}

/** Replays the given values, then throws. */
export function scriptedRng(...values: number[]): Rng {
  return () => {
    const value = values.shift();
    if (value === undefined) throw new Error('RNG exhausted');
    return value;
  };
}

/** Number of possible secrets for a configuration. */
export function candidateCount({ colors, length, allowRepeats }: PuzzleConfig): number {
  let total = 1;
  for (let i = 0; i < length; i++) total *= colors.length - (allowRepeats ? 0 : i);
  return total;
}

export function makeConfig(overrides: Partial<PuzzleConfig> = {}): PuzzleConfig {
  return {
    colors: ['A', 'B', 'C', 'D', 'E'],
    length: 4,
    allowRepeats: true,
    maxAttempts: 3,
    ...overrides,
  };
}
