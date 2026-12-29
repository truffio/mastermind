import type { ColorId } from '../engine/types';

const FILLS: Record<ColorId, string> = {
  red: '#d8342f',
  orange: '#f7902a',
  yellow: '#f9dc3c',
  green: '#2f9b56',
  blue: '#3b8eea',
  purple: '#74309f',
  white: '#ffffff',
  black: '#1b1d20',
};

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Decorative markup: the surrounding element must carry the color's name. */
export function pegHtml(id: ColorId, order = 0): string {
  return `<span class="peg" style="--fill:${FILLS[id] ?? 'transparent'};--i:${order}"></span>`;
}
