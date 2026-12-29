import type { Rng } from '../engine/generator';
import { newGame, reduce, type ActionError } from '../engine/reducer';
import type { GameState, PuzzleConfig, ColorId } from '../engine/types';
import { guessError } from '../engine/validate';

type Draft = GameState['draft'];

export interface View {
  readonly game: GameState;
  readonly activeSlot: number;
  /** Earlier drafts of the current guess, oldest first. */
  readonly undo: readonly Draft[];
}

export interface StoreOptions {
  readonly now?: () => number;
  readonly createId?: () => string;
  readonly rng?: Rng;
  /** A saved game to continue instead of starting a new one. */
  readonly resume?: GameState | null;
}

/** Holds the current game plus editing state that the rules do not care about. */
export function createStore(config: PuzzleConfig, options: StoreOptions = {}) {
  const now = options.now ?? Date.now;
  const createId = options.createId ?? (() => `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const listeners = new Set<(view: View) => void>();

  const fresh = (cfg: PuzzleConfig): View => ({
    game: newGame(cfg, { gameId: createId(), startedAt: now(), rng: options.rng }),
    activeSlot: 0,
    undo: [],
  });
  let view: View = options.resume
    ? {
        game: options.resume,
        activeSlot: Math.max(0, options.resume.draft.indexOf(null)),
        undo: [],
      }
    : fresh(config);

  function update(next: View): void {
    view = next;
    for (const listener of listeners) listener(view);
  }

  /** Applies a draft edit, recording it for undo if it changed anything. */
  function edit(slot: number, color: ColorId | null, activeSlot: number): ActionError | null {
    const before = view.game.draft;
    const { state, error } = reduce(view.game, { type: 'setSlot', slot, color });
    if (error) return error;
    const undo = before[slot] === color ? view.undo : [...view.undo, before];
    update({ game: state, activeSlot, undo });
    return null;
  }

  return {
    get view(): View {
      return view;
    },
    subscribe(listener: (view: View) => void): void {
      listeners.add(listener);
    },
    start(cfg: PuzzleConfig): void {
      update(fresh(cfg));
    },
    selectSlot(slot: number): void {
      if (slot >= 0 && slot < view.game.config.length) update({ ...view, activeSlot: slot });
    },
    /** Fills the active slot, then moves to the next empty one. */
    insert(color: ColorId): ActionError | null {
      const { game, activeSlot } = view;
      if (!game.config.allowRepeats) {
        const usedAt = game.draft.indexOf(color);
        if (usedAt !== -1 && usedAt !== activeSlot) return 'repeated-color';
      }
      const { length } = game.config;
      let next = activeSlot;
      for (let step = 1; step < length; step++) {
        const slot = (activeSlot + step) % length;
        if (game.draft[slot] === null) {
          next = slot;
          break;
        }
      }
      return edit(activeSlot, color, next);
    },
    /** Clears the active slot, or the one before it if the active slot is empty. */
    erase(): void {
      const { game, activeSlot } = view;
      const slot = game.draft[activeSlot] === null ? Math.max(0, activeSlot - 1) : activeSlot;
      edit(slot, null, slot);
    },
    clear(): void {
      const before = view.game.draft;
      if (before.every((s) => s === null)) return;
      const { state, error } = reduce(view.game, { type: 'clearDraft' });
      if (!error) update({ game: state, activeSlot: 0, undo: [...view.undo, before] });
    },
    undo(): void {
      const previous = view.undo.at(-1);
      if (!previous) return;
      let { game } = view;
      const changed = previous.findIndex((s, i) => s !== game.draft[i]);
      previous.forEach((color, slot) => {
        game = reduce(game, { type: 'setSlot', slot, color }).state;
      });
      update({ game, activeSlot: Math.max(0, changed), undo: view.undo.slice(0, -1) });
    },
    submit(): ActionError | null {
      const { state, error } = reduce(view.game, { type: 'submit', at: now() });
      if (!error) update({ game: state, activeSlot: 0, undo: [] });
      return error;
    },
  };
}

export type Store = ReturnType<typeof createStore>;

export function canSubmit(game: GameState): boolean {
  return game.status === 'playing' && guessError(game.config, game.draft) === null;
}
