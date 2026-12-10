/**
 * Which piece a ray hits, worked out from the exact shapes (a cube and balls), and which axis a click
 * there means. No meshes involved, so it stays quick with 116 curved pieces.
 */

import { type Vec3, dot, mat3Transpose, mat3Vec, sub } from '../puzzle/vec';
import { CUT_RADIUS } from './config';
import { sphereCenter } from './geometry';
import { PIECES, SHAPES } from './pieces';
import type { AndromedaState } from './state';

type Span = readonly [number, number];

/** The stretch of the ray o + t d (|d| = 1) inside the cut ball of axis k, if any. */
function ballSpan(o: Vec3, d: Vec3, k: number): Span | null {
  const m = sub(o, sphereCenter(k));
  const b = dot(m, d);
  const disc = b * b - (dot(m, m) - CUT_RADIUS * CUT_RADIUS);
  if (disc <= 0) return null;
  const r = Math.sqrt(disc);
  return [-b - r, -b + r];
}

function cubeSpan(o: Vec3, d: Vec3): Span | null {
  let lo = -Infinity;
  let hi = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-12) {
      if (Math.abs(o[i]) > 1) return null;
      continue;
    }
    const a = (-1 - o[i]) / d[i];
    const b = (1 - o[i]) / d[i];
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
  }
  return lo < hi ? [lo, hi] : null;
}

/** Where the ray first enters a shape (in the shape's own frame), or Infinity. */
function enterShape(o: Vec3, d: Vec3, shape: number): number {
  const s = SHAPES[shape];
  const cube = cubeSpan(o, d);
  if (!cube) return Infinity;
  let [lo, hi] = cube;
  for (const k of s.inside) {
    const span = ballSpan(o, d, k);
    if (!span) return Infinity;
    lo = Math.max(lo, span[0]);
    hi = Math.min(hi, span[1]);
    if (lo >= hi) return Infinity;
  }
  let parts: Span[] = [[lo, hi]];
  for (const k of s.outside) {
    const cut = ballSpan(o, d, k);
    if (!cut) continue;
    parts = parts.flatMap(([a, b]): Span[] => {
      const out: Span[] = [];
      if (a < cut[0]) out.push([a, Math.min(b, cut[0])]);
      if (b > cut[1]) out.push([Math.max(a, cut[1]), b]);
      return out;
    });
  }
  let best = Infinity;
  for (const [a, b] of parts) if (b - a > 1e-9 && a >= 0) best = Math.min(best, a);
  return best;
}

export interface PieceHit {
  readonly piece: number;
  readonly point: Vec3;
}

/** The first piece along a ray given in the puzzle's frame. */
export function hitPiece(state: AndromedaState, origin: Vec3, direction: Vec3): PieceHit | null {
  let best = Infinity;
  let piece = -1;
  for (let i = 0; i < PIECES.length; i++) {
    const back = mat3Transpose(state.matrix(i));
    const t = enterShape(mat3Vec(back, origin), mat3Vec(back, direction), PIECES[i].shape);
    if (t < best) {
      best = t;
      piece = i;
    }
  }
  if (piece < 0) return null;
  return { piece, point: [origin[0] + best * direction[0], origin[1] + best * direction[1], origin[2] + best * direction[2]] };
}

/** A free axis wins over a blocked one that is nearer by less than this (units). */
const FREE_BONUS = 0.12;

/**
 * The axis meant by a click on `hit`: of the (1 to 3) axes that carry the piece, the one whose ball
 * the point is deepest in, leaning towards one that can actually turn.
 */
export function axisAt(state: AndromedaState, hit: PieceHit): number | null {
  const mask = state.model.sidesOf(PIECES[hit.piece].shape, state.pose[hit.piece]).inMask;
  const free = new Set(state.freeAxes());
  let best: number | null = null;
  let score = -Infinity;
  for (let j = 0; mask >> j; j++) {
    if (!(mask & (1 << j))) continue;
    const c = sphereCenter(j);
    const s = -Math.hypot(hit.point[0] - c[0], hit.point[1] - c[1], hit.point[2] - c[2]) + (free.has(j) ? FREE_BONUS : 0);
    if (s > score) {
      score = s;
      best = j;
    }
  }
  return best;
}
