import type { SymbolId } from '../engine/types';

interface Glyph {
  readonly name: string;
  readonly color: string;
  readonly shape: string;
  /** Baseline of the letter within the 48-unit box. */
  readonly y: number;
}

const GLYPHS: Record<SymbolId, Glyph> = {
  A: { name: 'circle', color: '#f39c8e', y: 31, shape: '<circle cx="24" cy="24" r="20"/>' },
  B: { name: 'triangle', color: '#f3d065', y: 37, shape: '<path d="M24 4 46 43H2Z"/>' },
  C: { name: 'square', color: '#8fbaec', y: 31, shape: '<path d="M6 6H42V42H6Z"/>' },
  D: { name: 'diamond', color: '#8fcf9f', y: 31, shape: '<path d="M24 1 47 24 24 47 1 24Z"/>' },
  E: { name: 'hexagon', color: '#bba7e8', y: 31, shape: '<path d="M24 2 43 13V35L24 46 5 35V13Z"/>' },
  F: {
    name: 'star',
    color: '#f5ab5c',
    y: 33,
    shape: '<path d="M24 2 31.100 15.300 45.900 18 35.400 28.800 37.500 43.700 24 37.200 10.500 43.700 12.600 28.800 2.100 18 16.900 15.300Z"/>',
  },
  G: { name: 'arch', color: '#f0a8ca', y: 32, shape: '<path d="M5 43V23A19 19 0 0 1 43 23V43H33V37H15V43Z"/>' },
  H: { name: 'cross', color: '#72cccd', y: 31, shape: '<path d="M14 3H34V14H45V34H34V45H14V34H3V14H14Z"/>' },
};

export function symbolName(id: SymbolId): string {
  const glyph = GLYPHS[id];
  return glyph ? `${id} ${glyph.name}` : id;
}

/** Decorative markup: the surrounding element must carry the symbol's name. */
export function symbolSvg(id: SymbolId): string {
  const glyph = GLYPHS[id];
  if (!glyph) return '';
  return (
    `<svg class="symbol" viewBox="0 0 48 48" aria-hidden="true" focusable="false">` +
    `<g fill="${glyph.color}">${glyph.shape}</g>` +
    `<text x="24" y="${glyph.y}">${id}</text></svg>`
  );
}
