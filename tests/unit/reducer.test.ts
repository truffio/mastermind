import { describe, expect, it } from 'vitest';
import { newGame, reduce, remainingAttempts } from '../../src/engine/reducer';
import type { GameState, PuzzleConfig } from '../../src/engine/types';
import { makeConfig, seededRng } from './helpers';

function game(secret = 'AABC', overrides: Partial<PuzzleConfig> = {}): GameState {
  const state = newGame(makeConfig(overrides), { gameId: 'g1', startedAt: 100, rng: seededRng(1) });
  return { ...state, secret: [...secret] };
}

function fill(state: GameState, guess: string): GameState {
  return [...guess].reduce((s, symbol, slot) => {
    const result = reduce(s, { type: 'setSlot', slot, symbol });
    expect(result.error).toBeNull();
    return result.state;
  }, state);
}

function play(state: GameState, guess: string, at = 200): GameState {
  const result = reduce(fill(state, guess), { type: 'submit', at });
  expect(result.error).toBeNull();
  return result.state;
}

describe('newGame', () => {
  it('starts playing with an empty draft and full attempts', () => {
    const state = game();
    expect(state).toMatchObject({ status: 'playing', attempts: [], startedAt: 100 });
    expect(state.draft).toEqual([null, null, null, null]);
    expect(remainingAttempts(state)).toBe(3);
  });
});

describe('editing the draft', () => {
  it('sets, replaces and clears slots without using an attempt', () => {
    let state = fill(game(), 'AB');
    state = reduce(state, { type: 'setSlot', slot: 0, symbol: 'C' }).state;
    state = reduce(state, { type: 'setSlot', slot: 1, symbol: null }).state;
    expect(state.draft).toEqual(['C', null, null, null]);
    expect(reduce(state, { type: 'clearDraft' }).state.draft).toEqual([null, null, null, null]);
    expect(remainingAttempts(state)).toBe(3);
  });

  it.each([-1, 4, 0.5])('rejects slot %s', (slot) => {
    const state = game();
    const result = reduce(state, { type: 'setSlot', slot, symbol: 'A' });
    expect(result.error).toBe('invalid-slot');
    expect(result.state).toBe(state);
  });

  it('rejects symbols outside the alphabet', () => {
    expect(reduce(game(), { type: 'setSlot', slot: 0, symbol: 'Z' }).error).toBe('unknown-symbol');
  });
});

describe('submitting', () => {
  it('records feedback, clears the draft and keeps the secret', () => {
    const before = game();
    const state = play(before, 'ABAD');
    expect(state.attempts).toEqual([
      { guess: ['A', 'B', 'A', 'D'], feedback: { exact: 1, elsewhere: 2 } },
    ]);
    expect(state.draft).toEqual([null, null, null, null]);
    expect(state.status).toBe('playing');
    expect(state.secret).toBe(before.secret);
    expect(before.attempts).toEqual([]);
  });

  it('rejects an incomplete guess without using an attempt', () => {
    const state = fill(game(), 'ABA');
    const result = reduce(state, { type: 'submit', at: 200 });
    expect(result.error).toBe('incomplete');
    expect(result.state).toBe(state);
  });

  it('rejects an out-of-alphabet draft, such as one from bad saved data', () => {
    const state = { ...game(), draft: ['A', 'B', 'C', 'Z'] };
    expect(reduce(state, { type: 'submit', at: 200 }).error).toBe('unknown-symbol');
  });

  it('rejects repeated symbols in a no-repeat game', () => {
    const state = fill(game('ABCD', { allowRepeats: false }), 'AABC');
    const result = reduce(state, { type: 'submit', at: 200 });
    expect(result.error).toBe('repeated-symbol');
    expect(result.state).toBe(state);
  });

  it('ignores an immediate second submit', () => {
    const state = play(game(), 'ABAD');
    const again = reduce(state, { type: 'submit', at: 201 });
    expect(again.error).toBe('incomplete');
    expect(again.state.attempts).toHaveLength(1);
  });
});

describe('ending the game', () => {
  it('wins on a correct guess', () => {
    expect(play(game(), 'AABC', 300)).toMatchObject({ status: 'won', finishedAt: 300 });
  });

  it('wins on a correct final guess', () => {
    const state = play(play(play(game(), 'DDDD'), 'EEEE'), 'AABC');
    expect(remainingAttempts(state)).toBe(0);
    expect(state.status).toBe('won');
  });

  it('loses on an incorrect final guess', () => {
    const state = play(play(play(game(), 'DDDD'), 'EEEE'), 'DDDD', 400);
    expect(state).toMatchObject({ status: 'lost', finishedAt: 400 });
  });

  it('can be abandoned', () => {
    expect(reduce(game(), { type: 'abandon', at: 500 }).state).toMatchObject({
      status: 'abandoned',
      finishedAt: 500,
    });
  });

  it.each(['won', 'lost', 'abandoned'] as const)('rejects every action once %s', (status) => {
    const state: GameState = { ...game(), status };
    for (const action of [
      { type: 'setSlot', slot: 0, symbol: 'A' },
      { type: 'clearDraft' },
      { type: 'submit', at: 1 },
      { type: 'abandon', at: 1 },
    ] as const) {
      const result = reduce(state, action);
      expect(result.error).toBe('game-over');
      expect(result.state).toBe(state);
    }
  });
});
