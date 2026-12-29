import type { PuzzleConfig, ColorId } from './types';

export type GuessError = 'incomplete' | 'unknown-color' | 'repeated-color';

/** Returns why a guess is invalid, or null if it can be submitted. */
export function guessError(
  config: PuzzleConfig,
  guess: readonly (ColorId | null)[],
): GuessError | null {
  if (guess.length !== config.length || guess.includes(null)) return 'incomplete';
  if (guess.some((s) => !config.colors.includes(s as ColorId))) return 'unknown-color';
  if (!config.allowRepeats && new Set(guess).size !== guess.length) return 'repeated-color';
  return null;
}

/** Throws RangeError if no playable puzzle can be made from the configuration. */
export function assertValidConfig(config: PuzzleConfig): void {
  const { colors, length, allowRepeats, maxAttempts } = config;
  if (!Number.isInteger(length) || length < 1) {
    throw new RangeError('Code length must be a positive integer');
  }
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new RangeError('Maximum attempts must be a positive integer');
  }
  if (colors.length === 0) throw new RangeError('At least one color is required');
  if (new Set(colors).size !== colors.length) {
    throw new RangeError('Colors must be unique');
  }
  if (!allowRepeats && length > colors.length) {
    throw new RangeError('Too few colors for a code without repeats');
  }
}
