import { describe, expect, it } from 'vitest';
import { cryptoRng, generateSecret, randomInt } from '../../src/engine/generator';
import { candidateCount, DEFAULT_PRESET_ID, getPreset, PRESETS } from '../../src/engine/presets';
import { guessError } from '../../src/engine/validate';
import { makeConfig, scriptedRng, seededRng } from './helpers';

describe('presets', () => {
  it('match the candidate-space sizes in the spec', () => {
    expect(PRESETS.map((p) => candidateCount(p.config))).toEqual([60, 840, 16807, 262144]);
  });

  it('match the attempt budgets in the spec', () => {
    expect(PRESETS.map((p) => p.config.maxAttempts)).toEqual([7, 9, 11, 13]);
  });

  it('default to College', () => {
    expect(getPreset(DEFAULT_PRESET_ID)?.name).toBe('College');
    expect(getPreset('nope')).toBeUndefined();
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
  it.each(PRESETS)('makes valid $name secrets', ({ config }) => {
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
    const config = makeConfig({ alphabet: ['A', 'B', 'C'], length: 2, allowRepeats });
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
    ['empty alphabet', { alphabet: [] }],
    ['duplicate alphabet symbols', { alphabet: ['A', 'A'] }],
    ['too few symbols without repeats', { length: 6, allowRepeats: false }],
  ])('rejects a config with %s', (_name, overrides) => {
    expect(() => generateSecret(makeConfig(overrides), seededRng(1))).toThrow(RangeError);
  });
});
