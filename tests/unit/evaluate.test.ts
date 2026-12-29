import { describe, expect, it } from 'vitest';
import { evaluate } from '../../src/engine/evaluate';
import { generateSecret } from '../../src/engine/generator';
import { createConfig } from '../../src/engine/rules';
import type { Feedback } from '../../src/engine/types';
import { seededRng } from './helpers';

/** Independent method: total color overlap, minus exact matches. */
function reference(secret: readonly string[], guess: readonly string[]): Feedback {
  const count = (code: readonly string[], s: string) => code.filter((x) => x === s).length;
  const exact = secret.filter((s, i) => s === guess[i]).length;
  const overlap = [...new Set(secret)].reduce(
    (sum, s) => sum + Math.min(count(secret, s), count(guess, s)),
    0,
  );
  return { exact, elsewhere: overlap - exact };
}

function allCodes(colors: readonly string[], length: number): string[][] {
  if (length === 0) return [[]];
  return allCodes(colors, length - 1).flatMap((code) => colors.map((s) => [...code, s]));
}

describe('evaluate', () => {
  it.each([
    ['ABCD', 'ABCD', 4, 0],
    ['ABCD', 'DCBA', 0, 4],
    ['AABC', 'AAAA', 2, 0],
    ['AABC', 'ABAD', 1, 2],
    ['AABC', 'BBAA', 0, 3],
    ['ABCD', 'EEEE', 0, 0],
  ])('scores spec example %s / %s', (secret, guess, exact, elsewhere) => {
    expect(evaluate([...secret], [...guess])).toEqual({ exact, elsewhere });
  });

  it('matches the reference for every pair of small codes', () => {
    const codes = [1, 2, 3, 4].map((length) => allCodes(['A', 'B', 'C'], length));
    const mismatches: string[] = [];
    for (const group of codes) {
      for (const secret of group) {
        for (const guess of group) {
          const actual = evaluate(secret, guess);
          const expected = reference(secret, guess);
          if (actual.exact !== expected.exact || actual.elsewhere !== expected.elsewhere) {
            mismatches.push(`${secret.join('')}/${guess.join('')}`);
          }
        }
      }
    }
    expect(mismatches).toEqual([]);
  });

  it.each([true, false])('holds invariants on random codes (repeats: %s)', (repeats) => {
    const config = createConfig(repeats);
    const rng = seededRng(42);
    for (let i = 0; i < 500; i++) {
      const secret = generateSecret(config, rng);
      const guess = generateSecret(config, rng);
      const result = evaluate(secret, guess);
      expect(result).toEqual(reference(secret, guess));
      expect(result).toEqual(evaluate(guess, secret));
      expect(result.exact + result.elsewhere).toBeLessThanOrEqual(config.length);
    }
  });

  it('does not mutate its inputs', () => {
    const secret = Object.freeze(['A', 'A', 'B', 'C']);
    const guess = Object.freeze(['A', 'B', 'A', 'D']);
    expect(() => evaluate(secret, guess)).not.toThrow();
  });

  it('rejects codes of different lengths', () => {
    expect(() => evaluate(['A'], ['A', 'B'])).toThrow(RangeError);
  });
});
