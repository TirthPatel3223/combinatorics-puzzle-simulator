/**
 * Notation: the Megaminx's face names U F R BR BL L D DR DBR B DBL DL, each a fifth clockwise seen from
 * outside, with ' 2 3 4, brackets (...)3 and commutators [X, Y] (src/megaminx/notation.ts). A turn moves
 * the whole half of the puzzle on that face's side of the middle.
 */

import { parseSequence as parseMinx } from '../megaminx/notation';
import type { Move } from './geometry';

export { formatMove, invertSequence } from '../megaminx/notation';

export function parseSequence(text: string): Move[] {
  try {
    return parseMinx(text);
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Invalid algorithm';
    throw new Error(message.replace(/: the Megaminx turns faces only.*$/, ' (turns are faces only, e.g. R, R\', R2)'));
  }
}
