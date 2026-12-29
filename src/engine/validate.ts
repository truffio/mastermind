import type { PuzzleConfig, SymbolId } from './types';

export type GuessError = 'incomplete' | 'unknown-symbol' | 'repeated-symbol';

/** Returns why a guess is invalid, or null if it can be submitted. */
export function guessError(
  config: PuzzleConfig,
  guess: readonly (SymbolId | null)[],
): GuessError | null {
  if (guess.length !== config.length || guess.includes(null)) return 'incomplete';
  if (guess.some((s) => !config.alphabet.includes(s as SymbolId))) return 'unknown-symbol';
  if (!config.allowRepeats && new Set(guess).size !== guess.length) return 'repeated-symbol';
  return null;
}

/** Throws RangeError if no playable puzzle can be made from the configuration. */
export function assertValidConfig(config: PuzzleConfig): void {
  const { alphabet, length, allowRepeats, maxAttempts } = config;
  if (!Number.isInteger(length) || length < 1) {
    throw new RangeError('Code length must be a positive integer');
  }
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new RangeError('Maximum attempts must be a positive integer');
  }
  if (alphabet.length === 0) throw new RangeError('Alphabet must not be empty');
  if (new Set(alphabet).size !== alphabet.length) {
    throw new RangeError('Alphabet symbols must be unique');
  }
  if (!allowRepeats && length > alphabet.length) {
    throw new RangeError('Alphabet is too small for a code without repeats');
  }
}
