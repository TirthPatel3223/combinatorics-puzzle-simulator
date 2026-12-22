/**
 * Which piece is under a ray, and which disc a click on it turns.
 *
 * A piece belongs to one, two or three discs; a click means the free one whose middle is nearest to
 * the point clicked. The corners belong to none.
 */

import { type Vec3, add, dot, scale } from '../puzzle/vec';
import { AXES } from './geometry';
import { SHAPE_SAMPLES } from './samples';
import type { AjMorphixState } from './state';

export interface PickHit {
  readonly piece: number;
  readonly point: Vec3;
}

/** Ray-cast against every piece's samples, returning the nearest hit. */
export function hitPiece(state: AjMorphixState, origin: Vec3, dir: Vec3): PickHit | null {
  let bestT = Infinity;
  let bestPiece = -1;
  let bestPt: Vec3 = [0, 0, 0];

  for (let i = 0; i < state.model.placements.length; i++) {
    const s = SHAPE_SAMPLES[state.model.placements[i].shape];
    const m = state.matrix(i);
    const cx = m[0] * s.center[0] + m[1] * s.center[1] + m[2] * s.center[2];
    const cy = m[3] * s.center[0] + m[4] * s.center[1] + m[5] * s.center[2];
    const cz = m[6] * s.center[0] + m[7] * s.center[1] + m[8] * s.center[2];

    const ocx = origin[0] - cx;
    const ocy = origin[1] - cy;
    const ocz = origin[2] - cz;
    const b = ocx * dir[0] + ocy * dir[1] + ocz * dir[2];
    const c = ocx * ocx + ocy * ocy + ocz * ocz - (s.radius + 0.04) ** 2;
    const disc = b * b - c;
    if (disc < 0) continue;
    if (-b - Math.sqrt(disc) >= bestT) continue;

    let hitT = Infinity;
    const pts = s.pts;
    for (let k = 0; k < pts.length; k += 3) {
      const vx = m[0] * pts[k] + m[1] * pts[k + 1] + m[2] * pts[k + 2] - origin[0];
      const vy = m[3] * pts[k] + m[4] * pts[k + 1] + m[5] * pts[k + 2] - origin[1];
      const vz = m[6] * pts[k] + m[7] * pts[k + 1] + m[8] * pts[k + 2] - origin[2];
      const proj = vx * dir[0] + vy * dir[1] + vz * dir[2];
      if (proj < 0) continue;
      const d2 = vx * vx + vy * vy + vz * vz - proj * proj;
      if (d2 < 0.0025 && proj < hitT) hitT = proj;
    }
    if (hitT < bestT) {
      bestT = hitT;
      bestPiece = i;
      bestPt = add(origin, scale(dir, hitT));
    }
  }

  return bestPiece >= 0 ? { piece: bestPiece, point: bestPt } : null;
}

/** The disc a click on `hit` turns, preferring discs that are free; null on the fixed corners. */
export function axisAt(state: AjMorphixState, hit: PickHit): number | null {
  const holding = AXES.flatMap((_, k) => (state.members(k).includes(hit.piece) ? [k] : []));
  if (holding.length === 0) return null;
  const free = holding.filter((k) => state.canTurn(k));
  const nearness = (k: number) => dot(hit.point, AXES[k]);
  return (free.length ? free : holding).reduce((a, b) => (nearness(b) > nearness(a) ? b : a));
}
