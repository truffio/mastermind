import { describe, expect, it } from 'vitest';
import { newGame, reduce } from '../../src/engine/reducer';
import { createConfig } from '../../src/engine/rules';
import type { GameState } from '../../src/engine/types';
import { deserialize, serialize } from '../../src/storage/persistence';
import { seededRng } from './helpers';

const SECRET = ['red', 'blue', 'green', 'white'];
const WRONG = ['black', 'black', 'black', 'black'];

function game(guesses: string[][] = [], allowRepeats = true): GameState {
  let state: GameState = {
    ...newGame(createConfig(allowRepeats), { gameId: 'g', startedAt: 1000, rng: seededRng(1) }),
    secret: SECRET,
  };
  for (const guess of guesses) {
    guess.forEach((color, slot) => {
      state = reduce(state, { type: 'setSlot', slot, color }).state;
    });
    state = reduce(state, { type: 'submit', at: 5000 }).state;
  }
  return state;
}

function tampered(changes: Record<string, unknown>, allowRepeats = true): GameState | null {
  const data = JSON.parse(serialize(game([], allowRepeats), 5000));
  return deserialize(JSON.stringify({ ...data, ...changes }), 9000);
}

describe('saved games', () => {
  it('restores a game in progress, without counting time away', () => {
    const before = reduce(game([WRONG]), { type: 'setSlot', slot: 1, color: 'red' }).state;
    const after = deserialize(serialize(before, 5000), 100_000);
    expect(after).toEqual({ ...before, startedAt: 96_000 });
  });

  it.each([
    ['won', [WRONG, SECRET]],
    ['lost', Array.from({ length: 10 }, () => WRONG)],
  ])('restores a %s game with its play time', (status, guesses) => {
    const after = deserialize(serialize(game(guesses), 50_000), 100_000)!;
    expect(after.status).toBe(status);
    expect(after.finishedAt! - after.startedAt).toBe(4000);
  });

  it('accepts the untouched data used by the damage tests', () => {
    expect(tampered({})).not.toBeNull();
    expect(tampered({}, false)).not.toBeNull();
  });

  it.each([
    ['another version', { version: 2 }],
    ['no secret', { secret: undefined }],
    ['a short secret', { secret: ['red'] }],
    ['an unknown color', { secret: ['red', 'blue', 'green', 'beige'] }],
    ['a broken guess', { guesses: [['red']] }],
    ['a guess that is not a list', { guesses: [null] }],
    ['too many guesses', { guesses: Array.from({ length: 11 }, () => WRONG) }],
    ['a guess after winning', { guesses: [SECRET, WRONG] }],
    ['a short draft', { draft: [null] }],
    ['an unknown draft color', { draft: ['beige', null, null, null] }],
    ['a negative play time', { elapsed: -1 }],
  ])('rejects %s', (_name, changes) => {
    expect(tampered(changes)).toBeNull();
  });

  it('rejects repeats in a no-repeat game', () => {
    expect(tampered({ secret: ['red', 'red', 'blue', 'green'] }, false)).toBeNull();
    expect(tampered({ guesses: [WRONG] }, false)).toBeNull();
    expect(tampered({ draft: ['red', 'red', null, null] }, false)).toBeNull();
  });

  it.each(['', 'null', '[]', '3', '{"version":1', '{"version":1}'])('rejects %j', (text) => {
    expect(deserialize(text, 0)).toBeNull();
  });
});
