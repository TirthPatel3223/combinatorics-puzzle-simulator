/** Which turn does a click on a piece make? */

import { type Vec3, distance } from '../puzzle/vec';
import { CORNERS } from './geometry';
import type { MultiSkewbState } from './state';

/**
 * Of the corners whose turn would carry the piece, the one nearest to the clicked point (puzzle
 * frame). Null for the core, which no turn carries.
 */
export function cornerFor(state: MultiSkewbState, piece: number, point: Vec3): number | null {
  let best: number | null = null;
  for (const k of state.caps(piece)) {
    if (best === null || distance(point, CORNERS[k].vertex) < distance(point, CORNERS[best].vertex)) best = k;
  }
  return best;
}
