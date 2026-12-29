import type { PuzzleConfig, SymbolId } from './types';
import { assertValidConfig } from './validate';

/** Returns a uniformly distributed unsigned 32-bit integer. */
export type Rng = () => number;

const UINT32_RANGE = 2 ** 32;

export const cryptoRng: Rng = () => crypto.getRandomValues(new Uint32Array(1))[0]!;

/** Unbiased integer in [0, max), using rejection sampling. */
export function randomInt(rng: Rng, max: number): number {
  if (!Number.isInteger(max) || max < 1 || max > UINT32_RANGE) {
    throw new RangeError('max must be an integer from 1 to 2^32');
  }
  const limit = UINT32_RANGE - (UINT32_RANGE % max);
  let value = rng();
  while (value >= limit) value = rng();
  return value % max;
}

export function generateSecret(config: PuzzleConfig, rng: Rng = cryptoRng): SymbolId[] {
  assertValidConfig(config);
  const { alphabet, length, allowRepeats } = config;
  if (allowRepeats) {
    return Array.from({ length }, () => alphabet[randomInt(rng, alphabet.length)]!);
  }
  // Fisher-Yates, stopping once the first `length` positions are settled.
  const pool = [...alphabet];
  for (let i = 0; i < length; i++) {
    const j = i + randomInt(rng, pool.length - i);
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, length);
}
