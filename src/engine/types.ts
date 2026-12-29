export type ColorId = string;
export type Status = 'playing' | 'won' | 'lost' | 'abandoned';

export interface PuzzleConfig {
  readonly colors: readonly ColorId[];
  readonly length: number;
  readonly allowRepeats: boolean;
  readonly maxAttempts: number;
}

export interface Feedback {
  readonly exact: number;
  readonly elsewhere: number;
}

export interface Attempt {
  readonly guess: readonly ColorId[];
  readonly feedback: Feedback;
}

export interface GameState {
  readonly gameId: string;
  readonly config: PuzzleConfig;
  readonly secret: readonly ColorId[];
  readonly attempts: readonly Attempt[];
  readonly draft: readonly (ColorId | null)[];
  readonly status: Status;
  readonly startedAt: number;
  readonly finishedAt?: number;
  readonly assisted: boolean;
}
