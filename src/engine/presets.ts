import type { PuzzleConfig, SymbolId } from './types';

export const SYMBOLS: readonly SymbolId[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export interface Preset {
  readonly name: string;
  readonly config: PuzzleConfig;
}

function preset(
  presetId: string,
  name: string,
  length: number,
  alphabetSize: number,
  allowRepeats: boolean,
  maxAttempts: number,
): Preset {
  const alphabet = SYMBOLS.slice(0, alphabetSize);
  return { name, config: { presetId, alphabet, length, allowRepeats, maxAttempts } };
}

export const PRESETS: readonly Preset[] = [
  preset('elementary', 'Elementary', 3, 5, false, 7),
  preset('secondary', 'Secondary', 4, 7, false, 9),
  preset('college', 'College', 5, 7, true, 11),
  preset('university', 'University', 6, 8, true, 13),
];

export const DEFAULT_PRESET_ID = 'college';

export function getPreset(id: string): Preset | undefined {
  return PRESETS.find((p) => p.config.presetId === id);
}

/** Number of possible secrets for a configuration. */
export function candidateCount(config: PuzzleConfig): number {
  let total = 1;
  for (let i = 0; i < config.length; i++) {
    total *= config.allowRepeats ? config.alphabet.length : config.alphabet.length - i;
  }
  return total;
}
