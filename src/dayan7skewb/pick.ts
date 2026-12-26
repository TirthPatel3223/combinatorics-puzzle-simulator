/** Which turn does a click on a piece make? */

import { type Vec3, distance } from '../puzzle/vec';
import { CORNERS, type Depth, inPart } from './geometry';
import type { Dayan7SkewbState } from './state';

export interface Part {
  readonly corner: number;
  readonly depth: Depth;
}

/**
 * Of the corners whose turn to `depth` would carry the piece, the one nearest to the clicked point
 * (puzzle frame). Null when no corner's turn to that depth carries it (a centre is in no slice).
 */
export function partAt(state: Dayan7SkewbState, piece: number, point: Vec3, depth: Depth): Part | null {
  let best: number | null = null;
  for (let c = 0; c < CORNERS.length; c++) {
    if (!inPart(state.point(piece), c, depth)) continue;
    if (best === null || distance(point, CORNERS[c].vertex) < distance(point, CORNERS[best].vertex)) best = c;
  }
  return best === null ? null : { corner: best, depth };
}
