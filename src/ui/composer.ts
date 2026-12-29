import type { SymbolId } from '../engine/types';
import { find } from './dom';
import { canSubmit, type Store, type View } from './store';
import { symbolName, symbolSvg } from './symbols';

function setDisabled(button: HTMLButtonElement, disabled: boolean): void {
  // aria-disabled rather than disabled, so a focused button does not lose focus.
  button.setAttribute('aria-disabled', String(disabled));
}

/** Slots, symbol palette and guess actions. */
export function createComposer(
  root: HTMLElement,
  store: Store,
  actions: { insert: (symbol: SymbolId) => void; submit: () => void },
) {
  root.innerHTML = `
    <div class="strip slots" role="group" aria-label="Your guess"></div>
    <div class="palette" role="group" aria-label="Symbols"></div>
    <p class="notice" role="status"></p>
    <div class="actions">
      <button type="button" data-undo>Undo</button>
      <button type="button" data-clear>Clear</button>
      <button type="button" class="primary" data-submit>Check guess</button>
    </div>`;
  const slots = find<HTMLElement>(root, '.slots');
  const palette = find<HTMLElement>(root, '.palette');
  const notice = find<HTMLElement>(root, '.notice');
  const undo = find<HTMLButtonElement>(root, '[data-undo]');
  const clear = find<HTMLButtonElement>(root, '[data-clear]');
  const submit = find<HTMLButtonElement>(root, '[data-submit]');
  let gameId = '';

  undo.addEventListener('click', () => store.undo());
  clear.addEventListener('click', () => store.clear());
  submit.addEventListener('click', () => actions.submit());

  function build({ game }: View): void {
    slots.replaceChildren(
      ...game.draft.map((_, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'cell';
        button.addEventListener('click', () => store.selectSlot(i));
        return button;
      }),
    );
    palette.replaceChildren(
      ...game.config.alphabet.map((symbol) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', symbolName(symbol));
        button.innerHTML = symbolSvg(symbol);
        button.addEventListener('click', () => actions.insert(symbol));
        return button;
      }),
    );
  }

  return {
    render(view: View): void {
      const { game, activeSlot } = view;
      if (game.gameId !== gameId) {
        gameId = game.gameId;
        build(view);
      }
      notice.textContent = '';
      game.draft.forEach((symbol, i) => {
        const button = slots.children[i] as HTMLButtonElement;
        button.setAttribute('aria-label', `Slot ${i + 1}, ${symbol ? symbolName(symbol) : 'empty'}`);
        if (i === activeSlot) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
        if (button.dataset.symbol !== (symbol ?? '')) {
          button.dataset.symbol = symbol ?? '';
          button.innerHTML = symbol ? symbolSvg(symbol) : '';
        }
      });
      game.config.alphabet.forEach((symbol, i) => {
        const usedAt = game.draft.indexOf(symbol);
        const used = !game.config.allowRepeats && usedAt !== -1 && usedAt !== activeSlot;
        setDisabled(palette.children[i] as HTMLButtonElement, used);
      });
      setDisabled(undo, view.undo.length === 0);
      setDisabled(clear, game.draft.every((s) => s === null));
      setDisabled(submit, !canSubmit(game));
    },
    notify(message: string): void {
      notice.textContent = message;
    },
    focusSlot(slot: number): void {
      (slots.children[slot] as HTMLButtonElement | undefined)?.focus();
    },
    contains(target: EventTarget | null): boolean {
      return target instanceof Node && (slots.contains(target) || palette.contains(target));
    },
    slotHasFocus(): boolean {
      return slots.contains(document.activeElement);
    },
  };
}
