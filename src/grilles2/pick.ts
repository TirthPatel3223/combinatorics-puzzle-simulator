/** Which turn does a click on a piece make? */

import { type Vec3, distance } from '../puzzle/vec';
import { CORNERS, FACE_NORMAL, type Move, inRegion } from './geometry';
import { FACE_IDS } from './config';
import type { GrillesState } from './state';

/** The point a turn is named after: a face's centre, or a corner. */
const anchorOf = (m: Move): Vec3 => (m.kind === 'face' ? FACE_NORMAL[m.face] : CORNERS[m.corner].vertex);

/**
 * The turn a click on a piece makes: of the turns that carry the piece, the one whose anchor (face centre
 * or corner) is nearest the clicked point (puzzle frame). A corner the piece sits in the tip of turns
 * its tip; otherwise the deep turn. Clockwise, like the buttons. Null when nothing carries the piece.
 */
export function partAt(state: GrillesState, piece: number, point: Vec3): Move | null {
  const at = state.point(piece);
  let best: Move | null = null;
  let bestD = Infinity;
  for (const face of FACE_IDS) {
    const m: Move = { kind: 'face', face, dir: 1 };
    if (!inRegion(at, m)) continue;
    const d = distance(point, anchorOf(m));
    if (d < bestD) {
      best = m;
      bestD = d;
    }
  }
  for (let c = 0; c < CORNERS.length; c++) {
    const depth = inRegion(at, { kind: 'corner', corner: c, depth: 'tip', dir: 1 }) ? 'tip' : 'deep';
    const m: Move = { kind: 'corner', corner: c, depth, dir: 1 };
    if (!inRegion(at, m)) continue;
    const d = distance(point, anchorOf(m));
    if (d < bestD) {
      best = m;
      bestD = d;
    }
  }
  return best;
}
