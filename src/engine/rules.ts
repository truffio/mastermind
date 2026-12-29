import type { ColorId, PuzzleConfig } from './types';

export const COLORS: readonly ColorId[] = [
  'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'white', 'black',
];
export const CODE_LENGTH = 4;
export const MAX_ATTEMPTS = 10;

/** Every game is 4 of 8 colors; repeats are the only choice. */
export function createConfig(allowRepeats: boolean): PuzzleConfig {
  return { colors: COLORS, length: CODE_LENGTH, allowRepeats, maxAttempts: MAX_ATTEMPTS };
}
