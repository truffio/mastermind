import '@fontsource-variable/atkinson-hyperlegible-next';
import './ui/styles.css';
import type { Rng } from './engine/generator';
import { remainingAttempts } from './engine/reducer';
import { createConfig } from './engine/rules';
import type { GameState, ColorId } from './engine/types';
import { loadGame, saveGame } from './storage/persistence';
import { createBoard } from './ui/board';
import { createComposer } from './ui/composer';
import { createHelpDialog, createNewGameDialog } from './ui/dialogs';
import { find, formatDuration, plural } from './ui/dom';
import { canSubmit, createStore } from './ui/store';
import { capitalize, pegHtml } from './ui/pegs';

/** Lets browser tests fix the secret of a repeat-enabled game. Removed from normal builds. */
function testRng(): Rng | undefined {
  if (import.meta.env.MODE !== 'e2e') return undefined;
  const secret = new URLSearchParams(location.search).get('testSecret');
  if (!secret) return undefined;
  let i = 0;
  return () => secret.charCodeAt(i++ % secret.length) - 49;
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
      <p class="answer">The code was <span class="secret" role="img"></span></p>
      <p data-time></p>
      <div class="actions">
        <button type="button" class="primary" data-replay>Play again</button>
      </div>
    </section>
  </main>
  <p class="sr-only" aria-live="polite" data-live></p>`;

const store = createStore(createConfig(true), { rng: testRng(), resume: loadGame() });
const board = createBoard(find(app, '.board'));
const composerRoot = find<HTMLElement>(app, '.composer');
const resultRoot = find<HTMLElement>(app, '.result');
const resultTitle = find<HTMLElement>(resultRoot, 'h2');
const live = find<HTMLElement>(app, '[data-live]');

function insert(color: ColorId): void {
  if (store.insert(color) === 'repeated-color') {
    composer.notify(`${capitalize(color)} is already in your guess. This game has no repeats.`);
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
    live.textContent = `Guess ${game.attempts.length}: ${exact} black, ${elsewhere} white. ${plural(remainingAttempts(game), 'attempt')} left.`;
    composer.focusSlot(0);
  } else {
    live.textContent = `${describeResult(game)}. The code was ${game.secret.join(', ')}.`;
    resultTitle.focus();
  }
}

const composer = createComposer(composerRoot, store, { insert, submit });

function start(allowRepeats: boolean): void {
  store.start(createConfig(allowRepeats));
  live.textContent = 'New game started.';
  composer.focusSlot(0);
}

const newGameDialog = createNewGameDialog(app, start);
const helpDialog = createHelpDialog(app);

function openNewGame(): void {
  const { game } = store.view;
  const touched = game.attempts.length > 0 || game.draft.some((s) => s !== null);
  newGameDialog.open(game.config.allowRepeats, game.status === 'playing' && touched);
}

find(app, '[data-new]').addEventListener('click', openNewGame);
find(app, '[data-help]').addEventListener('click', helpDialog.open);
find(app, '[data-replay]').addEventListener('click', () => start(store.view.game.config.allowRepeats));

function render(): void {
  const { view } = store;
  const { game } = view;
  const over = game.status !== 'playing';
  board.render(game);
  composer.render(view);
  composerRoot.hidden = over;
  resultRoot.hidden = !over;
  if (!over) find(resultRoot, '.secret').replaceChildren();
  if (over) {
    resultTitle.textContent = describeResult(game);
    // The code only enters the page once the game is lost; a win already shows it.
    find<HTMLElement>(resultRoot, '.answer').hidden = game.status !== 'lost';
    const secret = find<HTMLElement>(resultRoot, '.secret');
    secret.innerHTML = game.secret.map(pegHtml).join('');
    secret.setAttribute('aria-label', game.secret.join(', '));
    find(resultRoot, '[data-time]').textContent =
      `Time: ${formatDuration((game.finishedAt ?? game.startedAt) - game.startedAt)}.`;
  }
}

/** Runs a keyboard edit and focuses the active slot, so Enter never repeats Clear or Undo. */
function editByKey(edit: () => void): void {
  edit();
  composer.focusSlot(store.view.activeSlot);
}

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
  if (document.querySelector('dialog[open]') || store.view.game.status !== 'playing') return;
  const { game, activeSlot } = store.view;
  const { key } = event;

  if (key === 'Enter') {
    // Enter keeps its normal meaning on other buttons, and on colors until the guess is full.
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
  const color = /^[1-9]$/.test(key) ? game.config.colors[Number(key) - 1] : undefined;
  if (color) {
    event.preventDefault();
    editByKey(() => insert(color));
  }
});

store.subscribe(render);
store.subscribe(({ game }) => saveGame(game));
// Records play time up to the moment the page is left.
window.addEventListener('pagehide', () => saveGame(store.view.game));
render();
board.showNewest();
