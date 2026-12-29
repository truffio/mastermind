import { CODE_LENGTH, COLORS, MAX_ATTEMPTS } from '../engine/rules';
import { find } from './dom';

export function createNewGameDialog(root: HTMLElement, onStart: (allowRepeats: boolean) => void) {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'new-game-title');
  dialog.innerHTML = `
    <form method="dialog">
      <h2 id="new-game-title">New game</h2>
      <p class="warning">Your current game will end.</p>
      <label class="option">
        <input type="checkbox" name="repeats">
        <span><b>Allow repeats</b> The code can use the same color more than once.</span>
      </label>
      <div class="actions">
        <button value="cancel">Cancel</button>
        <button value="start" class="primary">Start game</button>
      </div>
    </form>`;
  root.append(dialog);
  const form = find<HTMLFormElement>(dialog, 'form');
  const warning = find<HTMLElement>(dialog, '.warning');
  const repeats = find<HTMLInputElement>(dialog, 'input');

  form.addEventListener('submit', (event) => {
    if ((event.submitter as HTMLButtonElement | null)?.value !== 'start') return;
    // Wait for the dialog to close, so it does not take focus back from the board.
    dialog.addEventListener('close', () => onStart(repeats.checked), { once: true });
  });

  return {
    open(allowRepeats: boolean, inProgress: boolean): void {
      warning.hidden = !inProgress;
      repeats.checked = allowRepeats;
      dialog.showModal();
      repeats.focus();
    },
  };
}

export function createHelpDialog(root: HTMLElement) {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'help-title');
  dialog.innerHTML = `
    <form method="dialog">
      <h2 id="help-title">How to play</h2>
      <p>Work out the hidden code: ${CODE_LENGTH} colors, in order, from a choice of ${COLORS.length}. You have ${MAX_ATTEMPTS} attempts.</p>
      <p>After each guess you get up to four dots:</p>
      <ul>
        <li><span class="clue single"><span class="dot black"></span></span><span>Black: a right color in the right place.</span></li>
        <li><span class="clue single"><span class="dot white"></span></span><span>White: a right color in the wrong place.</span></li>
      </ul>
      <p>The dots never say which colors they mean. For example, if the code is red, blue, green, white and you guess red, green, black, black, you get one black dot (red) and one white dot (green).</p>
      <p>On a keyboard, press 1 to ${COLORS.length} to place a color, the arrow keys to move, Backspace to clear and Enter to check.</p>
      <div class="actions"><button class="primary" autofocus>Close</button></div>
    </form>`;
  root.append(dialog);
  return { open: () => dialog.showModal() };
}
