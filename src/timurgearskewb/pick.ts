/** Which turn does a click on a piece make? */

import { type Vec3, distance } from '../puzzle/vec';
import { CORNERS, inHalf } from './geometry';
import type { TimurGearSkewbState } from './state';

/**
 * Of the corners whose turn would carry the piece, the one nearest to the clicked point (puzzle frame).
 * Every piece lies in the half of four corners, so there is always an answer.
 */
export function cornerAt(state: TimurGearSkewbState, piece: number, point: Vec3): number | null {
  let best: number | null = null;
  for (let c = 0; c < CORNERS.length; c++) {
    if (!inHalf(state.point(piece), c)) continue;
    if (best === null || distance(point, CORNERS[c].vertex) < distance(point, CORNERS[best].vertex)) best = c;
  }
  return best;
}
