import '@fontsource-variable/atkinson-hyperlegible-next';
import './ui/styles.css';
import { DEFAULT_PRESET_ID, getPreset, PRESETS } from './engine/presets';
import type { Rng } from './engine/generator';
import { remainingAttempts } from './engine/reducer';
import type { GameState, SymbolId } from './engine/types';
import { createBoard } from './ui/board';
import { createComposer } from './ui/composer';
import { createHelpDialog, createNewGameDialog } from './ui/dialogs';
import { find, formatDuration, plural } from './ui/dom';
import { canSubmit, createStore } from './ui/store';
import { symbolName } from './ui/symbols';

/** Lets browser tests fix the secret of a repeat-enabled game. Removed from normal builds. */
function testRng(): Rng | undefined {
  if (import.meta.env.MODE !== 'e2e') return undefined;
  const secret = new URLSearchParams(location.search).get('testSecret');
  if (!secret) return undefined;
  let i = 0;
  return () => secret.charCodeAt(i++ % secret.length) - 65;
}

const app = find<HTMLElement>(document, '#app');
app.innerHTML = `
  <header>
    <h1>Codebreaker</h1>
    <button type="button" data-help>How to play</button>
    <button type="button" data-new>New game</button>
  </header>
  <main>
    <div class="board"></div>
    <section class="composer" aria-label="Guess"></section>
    <section class="result" aria-labelledby="result-title" hidden>
      <h2 id="result-title" tabindex="-1"></h2>
      <p></p>
      <div class="actions">
        <button type="button" data-level>Change level</button>
        <button type="button" class="primary" data-replay>Play again</button>
      </div>
    </section>
  </main>
  <p class="sr-only" aria-live="polite" data-live></p>`;

const startPreset = getPreset(DEFAULT_PRESET_ID) ?? PRESETS[0]!;
const store = createStore(startPreset.config, { rng: testRng() });
const board = createBoard(find(app, '.board'));
const composerRoot = find<HTMLElement>(app, '.composer');
const resultRoot = find<HTMLElement>(app, '.result');
const resultTitle = find<HTMLElement>(resultRoot, 'h2');
const live = find<HTMLElement>(app, '[data-live]');

function insert(symbol: SymbolId): void {
  if (store.insert(symbol) === 'repeated-symbol') {
    composer.notify(`${symbolName(symbol)} is already in your guess. This level has no repeats.`);
  }
}

function describeResult(game: GameState): string {
  return game.status === 'won'
    ? `You cracked it in ${plural(game.attempts.length, 'attempt')}`
    : 'Out of attempts';
}

function submit(): void {
  const error = store.submit();
  if (error === 'incomplete') composer.notify('Fill every slot before you check.');
  if (error) return;
  const { game } = store.view;
  const { exact, elsewhere } = game.attempts.at(-1)!.feedback;
  board.showNewest();
  if (game.status === 'playing') {
    live.textContent = `Guess ${game.attempts.length}: ${exact} exact, ${elsewhere} elsewhere. ${plural(remainingAttempts(game), 'attempt')} left.`;
    composer.focusSlot(0);
  } else {
    live.textContent = `${describeResult(game)}. The code was ${game.secret.map(symbolName).join(', ')}.`;
    resultTitle.focus();
  }
}

const composer = createComposer(composerRoot, store, { insert, submit });

function start(config: GameState['config']): void {
  store.start(config);
  live.textContent = 'New game started.';
  composer.focusSlot(0);
}

const newGameDialog = createNewGameDialog(app, start);
const helpDialog = createHelpDialog(app);

function openNewGame(): void {
  const { game } = store.view;
  const touched = game.attempts.length > 0 || game.draft.some((s) => s !== null);
  newGameDialog.open(game.config.presetId, game.status === 'playing' && touched);
}

find(app, '[data-new]').addEventListener('click', openNewGame);
find(app, '[data-level]').addEventListener('click', openNewGame);
find(app, '[data-help]').addEventListener('click', helpDialog.open);
find(app, '[data-replay]').addEventListener('click', () => start(store.view.game.config));

function render(): void {
  const { view } = store;
  const { game } = view;
  const over = game.status !== 'playing';
  board.render(game);
  composer.render(view);
  composerRoot.hidden = over;
  resultRoot.hidden = !over;
  if (over) {
    resultTitle.textContent = describeResult(game);
    find(resultRoot, 'p').textContent =
      `${game.status === 'lost' ? 'The code is shown at the top. ' : ''}Time: ${formatDuration((game.finishedAt ?? game.startedAt) - game.startedAt)}.`;
  }
}

/** Runs a keyboard edit; if focus is on a slot, it follows the active one. */
function editByKey(edit: () => void): void {
  const moveFocus = composer.slotHasFocus();
  edit();
  if (moveFocus) composer.focusSlot(store.view.activeSlot);
}

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
  if (document.querySelector('dialog[open]') || store.view.game.status !== 'playing') return;
  const { game, activeSlot } = store.view;
  const { key } = event;

  if (key === 'Enter') {
    // Enter keeps its normal meaning on other buttons, and on symbols until the guess is full.
    const free = event.target === document.body || composer.contains(event.target);
    if (!free || !canSubmit(game)) return;
    event.preventDefault();
    if (!event.repeat) submit();
    return;
  }
  if (key === 'ArrowLeft' || key === 'ArrowRight') {
    event.preventDefault();
    const slot = activeSlot + (key === 'ArrowLeft' ? -1 : 1);
    editByKey(() => store.selectSlot(slot));
    return;
  }
  if (key === 'Backspace') {
    event.preventDefault();
    editByKey(() => store.erase());
    return;
  }
  const symbol = /^[1-9]$/.test(key)
    ? game.config.alphabet[Number(key) - 1]
    : game.config.alphabet.find((s) => s === key.toUpperCase());
  if (symbol) {
    event.preventDefault();
    editByKey(() => insert(symbol));
  }
});

store.subscribe(render);
render();
