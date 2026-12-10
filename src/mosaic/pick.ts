/** Which turn does a click on a piece make? */

import { type Vec3, distance } from '../puzzle/vec';
import { CORNERS, type Depth, inPart } from './geometry';
import type { MosaicState } from './state';
import { PIECES } from './pieces';

export interface Part {
  readonly corner: number;
  readonly depth: Depth;
}

/**
 * Of the corners whose turn would carry the piece, the one nearest to the clicked point (puzzle
 * frame). A corner tip turns just its tip; any other piece turns the corner deep. Null for the core,
 * which no turn carries.
 */
export function partAt(state: MosaicState, piece: number, point: Vec3): Part | null {
  const depth: Depth = PIECES[piece].kind === 'corner' ? 'tip' : 'deep';
  let best: number | null = null;
  for (let c = 0; c < CORNERS.length; c++) {
    if (!inPart(state.point(piece), c, depth)) continue;
    if (best === null || distance(point, CORNERS[c].vertex) < distance(point, CORNERS[best].vertex)) best = c;
  }
  return best === null ? null : { corner: best, depth };
}
