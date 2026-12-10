/**
 * Ray-to-piece and piece-to-axis picking for the LanLan Butterflower Cube.
 */

import { type Vec3, add, dot, length, scale, sub } from '../puzzle/vec';
import { CUT_SPHERES } from './geometry';
import { SHAPE_SAMPLES } from './samples';
import type { ButterflowerState } from './state';

export interface PickHit {
  readonly piece: number;
  readonly point: Vec3;
}

/** Ray-cast against every stickered piece's spherical shell & cube bounds, returning the nearest hit. */
export function hitPiece(state: ButterflowerState, origin: Vec3, dir: Vec3): PickHit | null {
  let bestT = Infinity;
  let bestPiece = -1;
  let bestPt: Vec3 = [0, 0, 0];

  for (let i = 0; i < state.model.placements.length; i++) {
    const shapeIdx = state.model.placements[i].shape;
    if (state.model.placements[i].colors.length === 0) continue; // ignore unstickered hubs/internal wedges
    const s = SHAPE_SAMPLES[shapeIdx];
    const m = state.matrix(i);
    // Transform bounding sphere center: m * s.center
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
    const t = -b - Math.sqrt(disc);
    if (t >= bestT) continue;

    // Fine check against transformed sample points closest to ray
    let hitT = Infinity;
    const pts = s.pts;
    for (let k = 0; k < pts.length; k += 3) {
      const wx = m[0] * pts[k] + m[1] * pts[k + 1] + m[2] * pts[k + 2];
      const wy = m[3] * pts[k] + m[4] * pts[k + 1] + m[5] * pts[k + 2];
      const wz = m[6] * pts[k] + m[7] * pts[k + 1] + m[8] * pts[k + 2];
      const vx = wx - origin[0];
      const vy = wy - origin[1];
      const vz = wz - origin[2];
      const proj = vx * dir[0] + vy * dir[1] + vz * dir[2];
      if (proj < 0) continue;
      const d2 = vx * vx + vy * vy + vz * vz - proj * proj;
      if (d2 < 0.0045 && proj < hitT) hitT = proj;
    }
    if (hitT < bestT) {
      bestT = hitT;
      bestPiece = i;
      bestPt = add(origin, scale(dir, hitT));
    }
  }

  return bestPiece >= 0 ? { piece: bestPiece, point: bestPt } : null;
}

/**
 * Choose which turning axis a click on `hit` controls:
 * among all cut spheres containing `hit.piece`, prefer free axes, then pick the one whose
 * sphere center / handle is nearest to `hit.point` (using normalized direction alignment).
 */
export function axisAt(state: ButterflowerState, hit: PickHit): number | null {
  const free = state.freeAxes();
  let bestFree = -1;
  let bestFreeScore = -Infinity;
  let bestAny = -1;
  let bestAnyScore = -Infinity;
  const pNorm = length(hit.point) > 1e-6 ? scale(hit.point, 1 / length(hit.point)) : hit.point;

  for (let a = 0; a < CUT_SPHERES.length; a++) {
    if (!state.members(a).includes(hit.piece)) continue;
    const sp = CUT_SPHERES[a];
    const dirA = scale(sp.center, 1 / sp.centerDist);
    // Corner caps (C) are compact around the corner; weight by proximity to hit direction.
    const sc = dot(pNorm, dirA) - length(sub(hit.point, dirA)) * 0.25;
    if (sc > bestAnyScore) {
      bestAnyScore = sc;
      bestAny = a;
    }
    if (free.has(a) && sc > bestFreeScore) {
      bestFreeScore = sc;
      bestFree = a;
    }
  }
  return bestFree >= 0 ? bestFree : bestAny >= 0 ? bestAny : null;
}
