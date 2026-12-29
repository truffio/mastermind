import { describe, expect, it } from 'vitest';
import { cryptoRng, generateSecret, randomInt } from '../../src/engine/generator';
import { createConfig } from '../../src/engine/rules';
import { guessError } from '../../src/engine/validate';
import { candidateCount, makeConfig, scriptedRng, seededRng } from './helpers';

describe('game rules', () => {
  it.each([[true, 4096], [false, 1680]])('uses 4 of 8 colors (repeats: %s)', (repeats, codes) => {
    const config = createConfig(repeats);
    expect(config).toMatchObject({ length: 4, allowRepeats: repeats, maxAttempts: 10 });
    expect(new Set(config.colors).size).toBe(8);
    expect(candidateCount(config)).toBe(codes);
  });
});

describe('randomInt', () => {
  it('rejects values that would bias the result', () => {
    // 2^32 % 7 = 4, so the top four values must be redrawn.
    expect(randomInt(scriptedRng(2 ** 32 - 1, 2 ** 32 - 4, 9), 7)).toBe(2);
    expect(randomInt(scriptedRng(2 ** 32 - 5), 7)).toBe(6);
  });

  it.each([0, -1, 1.5, NaN])('rejects max = %s', (max) => {
    expect(() => randomInt(() => 0, max)).toThrow(RangeError);
  });
});

describe('generateSecret', () => {
  it.each([true, false])('makes valid secrets (repeats: %s)', (repeats) => {
    const config = createConfig(repeats);
    const rng = seededRng(1);
    for (let i = 0; i < 300; i++) {
      expect(guessError(config, generateSecret(config, rng))).toBeNull();
    }
    expect(guessError(config, generateSecret(config, cryptoRng))).toBeNull();
  });

  it('is reproducible with the same RNG', () => {
    const config = makeConfig();
    expect(generateSecret(config, seededRng(7))).toEqual(generateSecret(config, seededRng(7)));
  });

  it.each([true, false])('is close to uniform (repeats: %s)', (allowRepeats) => {
    const config = makeConfig({ colors: ['A', 'B', 'C'], length: 2, allowRepeats });
    const rng = seededRng(99);
    const counts = new Map<string, number>();
    const draws = 18000;
    for (let i = 0; i < draws; i++) {
      const key = generateSecret(config, rng).join('');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const expected = draws / candidateCount(config);
    expect(counts.size).toBe(candidateCount(config));
    for (const n of counts.values()) expect(Math.abs(n - expected) / expected).toBeLessThan(0.1);
  });

  it.each([
    ['zero length', { length: 0 }],
    ['fractional length', { length: 2.5 }],
    ['no attempts', { maxAttempts: 0 }],
    ['empty colors', { colors: [] }],
    ['duplicate colors colors', { colors: ['A', 'A'] }],
    ['too few colors without repeats', { length: 6, allowRepeats: false }],
  ])('rejects a config with %s', (_name, overrides) => {
    expect(() => generateSecret(makeConfig(overrides), seededRng(1))).toThrow(RangeError);
  });
});
