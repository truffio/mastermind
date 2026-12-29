import { remainingAttempts } from '../engine/reducer';
import type { Attempt, GameState, ColorId } from '../engine/types';
import { find, plural } from './dom';
import { capitalize, pegHtml } from './pegs';

const EXACT_ICON =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="8" r="2.500" fill="currentColor"/></svg>';
const ELSEWHERE_ICON =
  '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5H13M10 2 13 5 10 8M14 11H3M6 8 3 11 6 14" fill="none" stroke="currentColor" stroke-width="2"/></svg>';

function namesOf(colors: readonly ColorId[]): string {
  return capitalize(colors.join(', '));
}

function attemptRow(attempt: Attempt, index: number): HTMLLIElement {
  const { exact, elsewhere } = attempt.feedback;
  const row = document.createElement('li');
  row.className = 'attempt';
  row.innerHTML = `
    <span class="attempt-number"><span class="sr-only">Guess </span>${index + 1}</span>
    <span class="attempt-code" role="img" aria-label="${namesOf(attempt.guess)}">${attempt.guess.map((color) => pegHtml(color)).join('')}</span>
    <span class="clue clue-exact"><b>${EXACT_ICON}${exact}</b> Exact</span>
    <span class="clue clue-elsewhere"><b>${ELSEWHERE_ICON}${elsewhere}</b> Elsewhere</span>`;
  return row;
}

/** Hidden code, puzzle status and the list of past guesses. */
export function createBoard(root: HTMLElement) {
  root.innerHTML = `
    <section class="puzzle" aria-label="Puzzle">
      <div class="row secret" role="img"></div>
      <p class="status"><span data-rules></span> <strong data-remaining></strong></p>
    </section>
    <section class="history" aria-label="Past guesses" tabindex="0">
      <p class="empty"></p>
      <ol></ol>
    </section>`;
  const secret = find<HTMLElement>(root, '.secret');
  const rules = find<HTMLElement>(root, '[data-rules]');
  const remaining = find<HTMLElement>(root, '[data-remaining]');
  const history = find<HTMLElement>(root, '.history');
  const empty = find<HTMLElement>(root, '.empty');
  const list = find<HTMLOListElement>(root, 'ol');
  let gameId = '';
  let revealed = false;

  return {
    render(game: GameState): void {
      const { config } = game;
      if (game.gameId !== gameId) {
        gameId = game.gameId;
        revealed = false;
        list.replaceChildren();
        secret.classList.remove('is-open');
        secret.setAttribute('aria-label', `Hidden code, ${plural(config.length, 'color')}`);
        secret.innerHTML = '<span class="cover"></span>'.repeat(config.length);
        rules.textContent = config.allowRepeats ? 'Repeats allowed' : 'No repeats';
        empty.textContent = `Choose ${config.length} colors and check your guess. Each guess tells you how many are in the right place.`;
      }
      remaining.textContent = `${plural(remainingAttempts(game), 'attempt')} left`;

      // The secret only enters the page once the game is over.
      if (!revealed && (game.status === 'won' || game.status === 'lost')) {
        revealed = true;
        secret.setAttribute('aria-label', `The code was ${game.secret.join(', ')}`);
        secret.innerHTML = game.secret.map(pegHtml).join('');
        secret.classList.add('is-open');
      }

      empty.hidden = game.attempts.length > 0;
      if (list.children.length < game.attempts.length) {
        for (let i = list.children.length; i < game.attempts.length; i++) {
          list.append(attemptRow(game.attempts[i]!, i));
        }
      }
    },
    /** Call after layout is final, since the panel below can change height. */
    showNewest(): void {
      history.scrollTop = history.scrollHeight;
    },
  };
}
