import { evaluate } from './evaluate';
import { cryptoRng, generateSecret, type Rng } from './generator';
import type { GameState, PuzzleConfig, SymbolId } from './types';
import { guessError, type GuessError } from './validate';

export type Action =
  /** Fill a slot, or clear it with a null symbol. */
  | { readonly type: 'setSlot'; readonly slot: number; readonly symbol: SymbolId | null }
  | { readonly type: 'clearDraft' }
  | { readonly type: 'submit'; readonly at: number }
  | { readonly type: 'abandon'; readonly at: number };

export type ActionError = GuessError | 'game-over' | 'invalid-slot';

export interface ActionResult {
  /** The same object as the input state when the action is rejected. */
  readonly state: GameState;
  readonly error: ActionError | null;
}

export interface NewGameOptions {
  readonly gameId: string;
  readonly startedAt: number;
  readonly rng?: Rng;
}

function emptyDraft(config: PuzzleConfig): null[] {
  return Array.from({ length: config.length }, () => null);
}

export function newGame(config: PuzzleConfig, options: NewGameOptions): GameState {
  return {
    gameId: options.gameId,
    config,
    secret: generateSecret(config, options.rng ?? cryptoRng),
    attempts: [],
    draft: emptyDraft(config),
    status: 'playing',
    startedAt: options.startedAt,
    assisted: false,
  };
}

export function remainingAttempts(state: GameState): number {
  return state.config.maxAttempts - state.attempts.length;
}

/** Applies an action to a game. Never mutates the given state. */
export function reduce(state: GameState, action: Action): ActionResult {
  const reject = (error: ActionError): ActionResult => ({ state, error });
  const accept = (next: GameState): ActionResult => ({ state: next, error: null });

  if (state.status !== 'playing') return reject('game-over');
  const { config } = state;

  switch (action.type) {
    case 'setSlot': {
      const { slot, symbol } = action;
      if (!Number.isInteger(slot) || slot < 0 || slot >= config.length) {
        return reject('invalid-slot');
      }
      if (symbol !== null && !config.alphabet.includes(symbol)) return reject('unknown-symbol');
      return accept({ ...state, draft: state.draft.map((s, i) => (i === slot ? symbol : s)) });
    }
    case 'clearDraft':
      return accept({ ...state, draft: emptyDraft(config) });
    case 'submit': {
      const error = guessError(config, state.draft);
      if (error) return reject(error);
      const guess = state.draft as readonly SymbolId[];
      const feedback = evaluate(state.secret, guess);
      const next: GameState = {
        ...state,
        attempts: [...state.attempts, { guess, feedback }],
        draft: emptyDraft(config),
      };
      // Checked before the attempt limit: a correct final guess wins.
      if (feedback.exact === config.length) {
        return accept({ ...next, status: 'won', finishedAt: action.at });
      }
      if (remainingAttempts(next) <= 0) {
        return accept({ ...next, status: 'lost', finishedAt: action.at });
      }
      return accept(next);
    }
    case 'abandon':
      return accept({ ...state, status: 'abandoned', finishedAt: action.at });
  }
}
