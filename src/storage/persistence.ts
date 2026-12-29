import { evaluate } from '../engine/evaluate';
import { createConfig } from '../engine/rules';
import type { ColorId, GameState, Status } from '../engine/types';
import { guessError } from '../engine/validate';

const KEY = 'mastermind:game';
const VERSION = 1;

/** Only what cannot be derived: feedback and status are recomputed on load. */
interface SavedGame {
  readonly version: typeof VERSION;
  readonly gameId: string;
  readonly allowRepeats: boolean;
  readonly secret: readonly ColorId[];
  readonly guesses: readonly (readonly ColorId[])[];
  readonly draft: readonly (ColorId | null)[];
  /** Play time so far, so time with the page closed does not count. */
  readonly elapsed: number;
}

export function serialize(game: GameState, now: number): string {
  const saved: SavedGame = {
    version: VERSION,
    gameId: game.gameId,
    allowRepeats: game.config.allowRepeats,
    secret: game.secret,
    guesses: game.attempts.map((a) => a.guess),
    draft: game.draft,
    elapsed: Math.max(0, (game.finishedAt ?? now) - game.startedAt),
  };
  return JSON.stringify(saved);
}

/** Rebuilds a game from saved text, or returns null if it is not a valid game. */
export function deserialize(text: string, now: number): GameState | null {
  let data: Partial<Record<keyof SavedGame, unknown>> | null;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || data.version !== VERSION) return null;
  const { gameId, allowRepeats, secret, guesses, draft, elapsed } = data;
  if (typeof gameId !== 'string' || typeof allowRepeats !== 'boolean') return null;
  if (typeof elapsed !== 'number' || !Number.isFinite(elapsed) || elapsed < 0) return null;
  if (!Array.isArray(secret) || !Array.isArray(guesses) || !Array.isArray(draft)) return null;

  const config = createConfig(allowRepeats);
  const isCode = (code: unknown): code is ColorId[] =>
    Array.isArray(code) && guessError(config, code) === null;
  if (!isCode(secret) || !guesses.every(isCode) || guesses.length > config.maxAttempts) return null;

  const placed = draft.filter((c) => c !== null);
  if (draft.length !== config.length || !placed.every((c) => config.colors.includes(c))) return null;
  if (!allowRepeats && new Set(placed).size !== placed.length) return null;

  const attempts = guesses.map((guess) => ({ guess, feedback: evaluate(secret, guess) }));
  const winner = attempts.findIndex((a) => a.feedback.exact === config.length);
  if (winner !== -1 && winner !== attempts.length - 1) return null;
  const status: Status =
    winner !== -1 ? 'won' : attempts.length === config.maxAttempts ? 'lost' : 'playing';

  const game: GameState = {
    gameId,
    config,
    secret,
    attempts,
    draft,
    status,
    startedAt: now - elapsed,
    assisted: false,
  };
  return status === 'playing' ? game : { ...game, finishedAt: now };
}

// Storage can be missing, full or blocked. The game still works without it.

export function saveGame(game: GameState): void {
  try {
    localStorage.setItem(KEY, serialize(game, Date.now()));
  } catch {
    // Keep playing in memory.
  }
}

export function loadGame(): GameState | null {
  try {
    const text = localStorage.getItem(KEY);
    return text === null ? null : deserialize(text, Date.now());
  } catch {
    return null;
  }
}
