/**
 * Ray-to-piece and piece-to-cut picking for the LanLan AJ Clover Mastermorphix Plus Cube.
 *
 * A piece belongs to up to two edges and two layers. A click means the edge nearest to the point
 * clicked; the layer is the shallow one when the clicked piece is part of it (a triangle or a
 * petal), and the deep one otherwise (a centre). In "wide" mode it is always the deep one.
 */

import { type Vec3, add, dot, length, scale } from '../puzzle/vec';
import { AXES, CUT_COUNT, type Layer, cutAxis, cutLayer } from './geometry';
import { SHAPE_SAMPLES } from './samples';
import type { AjMorphixState } from './state';

export interface PickHit {
  readonly piece: number;
  readonly point: Vec3;
}

/** Ray-cast against every stickered piece's samples, returning the nearest hit. */
export function hitPiece(state: AjMorphixState, origin: Vec3, dir: Vec3): PickHit | null {
  let bestT = Infinity;
  let bestPiece = -1;
  let bestPt: Vec3 = [0, 0, 0];

  for (let i = 0; i < state.model.placements.length; i++) {
    if (state.model.placements[i].colors.length === 0) continue; // hidden inner edges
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

/** The cut a click on `hit` turns, preferring cuts that are free. */
export function cutAt(state: AjMorphixState, hit: PickHit, wide: boolean): number | null {
  const n = length(hit.point);
  const p = n > 1e-6 ? scale(hit.point, 1 / n) : hit.point;
  const holding: number[] = [];
  for (let k = 0; k < CUT_COUNT; k++) {
    if (state.members(k).includes(hit.piece)) holding.push(k);
  }
  if (holding.length === 0) return null;
  const nearness = (k: number) => dot(p, AXES[cutAxis(k)]);
  const wanted: Layer = !wide && holding.some((k) => cutLayer(k) === 0) ? 0 : 1;
  const inLayer = holding.filter((k) => cutLayer(k) === wanted);
  const pool = inLayer.length ? inLayer : holding;
  const free = pool.filter((k) => state.canTurn(k));
  return (free.length ? free : pool).reduce((a, b) => (nearness(b) > nearness(a) ? b : a));
}
