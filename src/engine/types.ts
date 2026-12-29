export type SymbolId = string;
export type Status = 'playing' | 'won' | 'lost' | 'abandoned';

export interface PuzzleConfig {
  readonly presetId: string;
  readonly alphabet: readonly SymbolId[];
  readonly length: number;
  readonly allowRepeats: boolean;
  readonly maxAttempts: number;
}

export interface Feedback {
  readonly exact: number;
  readonly elsewhere: number;
}

export interface Attempt {
  readonly guess: readonly SymbolId[];
  readonly feedback: Feedback;
}

export interface GameState {
  readonly gameId: string;
  readonly config: PuzzleConfig;
  readonly secret: readonly SymbolId[];
  readonly attempts: readonly Attempt[];
  readonly draft: readonly (SymbolId | null)[];
  readonly status: Status;
  readonly startedAt: number;
  readonly finishedAt?: number;
  readonly assisted: boolean;
}
