import { beforeEach, describe, expect, it } from 'vitest';
import { canSubmit, createStore, type Store } from '../../src/ui/store';
import { makeConfig, seededRng } from './helpers';

let store: Store;
const draft = () => store.view.game.draft.map((s) => s ?? '.').join('');
const type = (symbols: string) => [...symbols].forEach((s) => store.insert(s));

beforeEach(() => {
  store = createStore(makeConfig(), { rng: seededRng(1), now: () => 1 });
});

describe('store', () => {
  it('fills slots in order and stays on the last one', () => {
    type('ABCD');
    expect(draft()).toBe('ABCD');
    expect(store.view.activeSlot).toBe(3);
    expect(canSubmit(store.view.game)).toBe(true);
  });

  it('moves to the next empty slot, wrapping around', () => {
    store.selectSlot(2);
    type('ABC');
    expect(draft()).toBe('C.AB');
    expect(store.view.activeSlot).toBe(1);
  });

  it('erases backwards', () => {
    type('AB');
    store.erase();
    expect(draft()).toBe('A...');
    store.erase();
    expect(draft()).toBe('....');
    expect(store.view.undo).toHaveLength(4);
    store.erase();
    expect(store.view.undo).toHaveLength(4);
  });

  it('undoes inserts, erases and clears one step at a time', () => {
    type('AB');
    store.clear();
    expect(draft()).toBe('....');
    store.undo();
    expect(draft()).toBe('AB..');
    store.undo();
    expect(draft()).toBe('A...');
    expect(store.view.activeSlot).toBe(1);
    store.undo();
    store.undo();
    expect(draft()).toBe('....');
  });

  it('cannot undo past a submitted guess', () => {
    type('ABCD');
    expect(store.submit()).toBeNull();
    store.undo();
    expect(draft()).toBe('....');
    expect(store.view.game.attempts).toHaveLength(1);
  });

  it('refuses a symbol used in another slot when repeats are off', () => {
    store.start(makeConfig({ allowRepeats: false }));
    type('A');
    expect(store.insert('A')).toBe('repeated-symbol');
    expect(draft()).toBe('A...');
    store.selectSlot(0);
    expect(store.insert('A')).toBeNull();
  });
});
