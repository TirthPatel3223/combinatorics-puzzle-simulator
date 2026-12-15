/**
 * Ray-vs-piece analytic picking for the LanLan Sunflower Cube.
 *
 * Intersects the ray with every piece's bounding cube and spherical cut walls, selects the closest
 * surface along the ray, and resolves the nearest active turning axis containing the hit point.
 */

import { type Vec3, dot, length, mat3Transpose, mat3Vec, sub } from '../puzzle/vec';
import { CORE_RADIUS } from './config';
import { AXES, AXIS_COUNT, CUT_SPHERES, sphereSd } from './geometry';
import { SHAPES } from './pieces';
import type { SunflowerState } from './state';

export interface PickHit {
  readonly piece: number;
  readonly point: Vec3;
  readonly normal: Vec3;
}

function rayBox(o: Vec3, d: Vec3): [number, number] | null {
  let t0 = -Infinity;
  let t1 = Infinity;
  for (let k = 0; k < 3; k++) {
    const inv = 1 / d[k];
    let a = (-1 - o[k]) * inv;
    let b = (1 - o[k]) * inv;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return null;
  }
  return t1 >= 0 ? [Math.max(0, t0), t1] : null;
}

/** Exact analytic test: is local point `p` inside `SHAPES[shape]`? */
function insideLocalShape(shape: number, p: Vec3, eps = 1e-4): boolean {
  if (Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2])) > 1 + eps) return false;
  if (shape === 0 && Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]) > 2.75) return false;
  if (length(p) < CORE_RADIUS - eps) return false;
  const s = SHAPES[shape];
  for (const k of s.inside) {
    if (sphereSd(k, p[0], p[1], p[2]) > eps) return false;
  }
  for (const k of s.outside) {
    if (sphereSd(k, p[0], p[1], p[2]) < -eps) return false;
  }
  return true;
}

function addSphereRoots(
  o: Vec3,
  d: Vec3,
  center: Vec3,
  r: number,
  tMin: number,
  tMax: number,
  out: number[],
): void {
  const ocx = o[0] - center[0];
  const ocy = o[1] - center[1];
  const ocz = o[2] - center[2];
  const b = ocx * d[0] + ocy * d[1] + ocz * d[2];
  const c = ocx * ocx + ocy * ocy + ocz * ocz - r * r;
  const disc = b * b - c;
  if (disc <= 0) return;
  const sd = Math.sqrt(disc);
  const t1 = -b - sd;
  const t2 = -b + sd;
  if (t1 > tMin && t1 < tMax) out.push(t1);
  if (t2 > tMin && t2 < tMax) out.push(t2);
}

/** Find the closest point on the puzzle under ray `(origin, dir)`. */
export function hitPiece(state: SunflowerState, origin: Vec3, dir: Vec3): PickHit | null {
  const dirLen = length(dir);
  const uDir: Vec3 = [dir[0] / dirLen, dir[1] / dirLen, dir[2] / dirLen];
  let bestT = Infinity;
  let bestHit: PickHit | null = null;

  for (let i = 0; i < state.model.placements.length; i++) {
    const p = state.model.placements[i];
    const m = state.matrix(i);
    const mt = mat3Transpose(m);
    const oLoc = mat3Vec(mt, origin);
    const dLoc = mat3Vec(mt, uDir);
    const span = rayBox(oLoc, dLoc);
    if (!span) continue;
    const tMin = span[0];
    const tMax = Math.min(span[1], bestT);
    if (tMin >= tMax) continue;

    const s = SHAPES[p.shape];
    const ts = [tMin, tMax];
    for (const k of s.inside) addSphereRoots(oLoc, dLoc, CUT_SPHERES[k].center, CUT_SPHERES[k].radius, tMin, tMax, ts);
    for (const k of s.outside) addSphereRoots(oLoc, dLoc, CUT_SPHERES[k].center, CUT_SPHERES[k].radius, tMin, tMax, ts);
    addSphereRoots(oLoc, dLoc, [0, 0, 0], CORE_RADIUS, tMin, tMax, ts);
    ts.sort((a, b) => a - b);

    let hitT = -1;
    for (let k = 0; k + 1 < ts.length; k++) {
      if (ts[k + 1] - ts[k] < 1e-6) continue;
      const mid = 0.5 * (ts[k] + ts[k + 1]);
      const mp: Vec3 = [oLoc[0] + mid * dLoc[0], oLoc[1] + mid * dLoc[1], oLoc[2] + mid * dLoc[2]];
      if (insideLocalShape(p.shape, mp, 1e-5)) {
        hitT = ts[k];
        break;
      }
    }

    if (hitT >= 0 && hitT < bestT) {
      bestT = hitT;
      const ptWorld: Vec3 = [origin[0] + hitT * uDir[0], origin[1] + hitT * uDir[1], origin[2] + hitT * uDir[2]];
      const ptLoc: Vec3 = [oLoc[0] + hitT * dLoc[0], oLoc[1] + hitT * dLoc[1], oLoc[2] + hitT * dLoc[2]];
      let nLoc: Vec3 = [0, 0, 1];
      let bestDist = Infinity;
      for (let f = 0; f < 3; f++) {
        const d = 1 - Math.abs(ptLoc[f]);
        if (d < bestDist) {
          bestDist = d;
          nLoc =
            f === 0
              ? [Math.sign(ptLoc[0]), 0, 0]
              : f === 1
                ? [0, Math.sign(ptLoc[1]), 0]
                : [0, 0, Math.sign(ptLoc[2])];
        }
      }
      for (const k of [...s.inside, ...s.outside]) {
        const d = Math.abs(sphereSd(k, ptLoc[0], ptLoc[1], ptLoc[2]));
        if (d < bestDist) {
          bestDist = d;
          const sp = CUT_SPHERES[k].center;
          const v = sub(ptLoc, sp);
          const l = length(v) || 1;
          nLoc = [v[0] / l, v[1] / l, v[2] / l];
        }
      }
      bestHit = { piece: i, point: ptWorld, normal: mat3Vec(m, nLoc) };
    }
  }
  return bestHit;
}

/** Pick the turning axis associated with `hit` (null on the fixed center-core). */
export function axisAt(state: SunflowerState, hit: PickHit): number | null {
  if (hit.piece === 0) return null;
  const free = state.freeAxes();
  let bestAxis: number | null = null;
  let bestScore = -Infinity;

  for (let a = 0; a < AXIS_COUNT; a++) {
    const inside = sphereSd(a, hit.point[0], hit.point[1], hit.point[2]) < 0.01;
    if (!inside) continue;
    const align = dot(AXES[a], hit.point);
    const score = (free.has(a) ? 10 : 0) + align;
    if (score > bestScore) {
      bestScore = score;
      bestAxis = a;
    }
  }
  return bestAxis;
}
