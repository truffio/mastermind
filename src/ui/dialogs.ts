import { PRESETS } from '../engine/presets';
import type { PuzzleConfig } from '../engine/types';
import { find } from './dom';

export function createNewGameDialog(root: HTMLElement, onStart: (config: PuzzleConfig) => void) {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'new-game-title');
  dialog.innerHTML = `
    <form method="dialog">
      <h2 id="new-game-title">New game</h2>
      <p class="warning">Your current game will end.</p>
      <fieldset>
        <legend>Level</legend>
        ${PRESETS.map(
          ({ name, config }) => `
          <label class="level">
            <input type="radio" name="level" value="${config.presetId}">
            <span><b>${name}</b> ${config.length} of ${config.alphabet.length} symbols, ${
              config.allowRepeats ? 'repeats allowed' : 'no repeats'
            }, ${config.maxAttempts} attempts</span>
          </label>`,
        ).join('')}
      </fieldset>
      <div class="actions">
        <button value="cancel" formnovalidate data-cancel>Cancel</button>
        <button value="start" class="primary">Start game</button>
      </div>
    </form>`;
  root.append(dialog);
  const form = find<HTMLFormElement>(dialog, 'form');
  const warning = find<HTMLElement>(dialog, '.warning');

  form.addEventListener('submit', (event) => {
    if ((event.submitter as HTMLButtonElement | null)?.value !== 'start') return;
    const id = new FormData(form).get('level');
    const preset = PRESETS.find((p) => p.config.presetId === id);
    // Wait for the dialog to close, so it does not take focus back from the board.
    if (preset) dialog.addEventListener('close', () => onStart(preset.config), { once: true });
  });

  return {
    open(presetId: string, inProgress: boolean): void {
      warning.hidden = !inProgress;
      for (const input of dialog.querySelectorAll<HTMLInputElement>('input')) {
        input.checked = input.value === presetId;
      }
      dialog.showModal();
      dialog.querySelector<HTMLInputElement>('input:checked')?.focus();
    },
  };
}

export function createHelpDialog(root: HTMLElement) {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'help-title');
  dialog.innerHTML = `
    <form method="dialog">
      <h2 id="help-title">How to play</h2>
      <p>Work out the hidden code before you run out of attempts.</p>
      <p>After each guess you get two counts:</p>
      <ul>
        <li><b>Exact</b> is how many symbols are in the right place.</li>
        <li><b>Elsewhere</b> is how many more are in the code, but in a different place.</li>
      </ul>
      <p>The counts never say which symbols they mean. For example, if the code is A B C D and you guess A C E E, you get 1 exact (A) and 1 elsewhere (C).</p>
      <p>On a keyboard, press A to H or 1 to 8 to place a symbol, the arrow keys to change slot, Backspace to clear and Enter to check.</p>
      <div class="actions"><button class="primary" autofocus>Close</button></div>
    </form>`;
  root.append(dialog);
  return { open: () => dialog.showModal() };
}
