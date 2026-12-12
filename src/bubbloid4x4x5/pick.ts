/** Which corner does a click on a piece turn? */

import { type Vec3, distance } from '../puzzle/vec';
import { CORNERS, inCorner } from './geometry';
import type { BubbloidState } from './state';

/**
 * Of the corners whose turn would carry the piece, the one nearest to the clicked point (puzzle
 * frame). Null for the core, which no corner carries.
 */
export function cornerAt(state: BubbloidState, piece: number, point: Vec3): number | null {
  let best: number | null = null;
  for (let c = 0; c < CORNERS.length; c++) {
    if (!inCorner(state.point(piece), c)) continue;
    if (best === null || distance(point, CORNERS[c].vertex) < distance(point, CORNERS[best].vertex)) best = c;
  }
  return best;
}
