/**
 * Exact sticker outlines on the domes of the AJ Clover Mastermorphix Plus.
 *
 * Every cut sphere and every other dome meets a face's dome in a circle, so a piece's top is a region of
 * the dome bounded by circular arcs. Keeping a margin from a circle on a sphere just makes the circle
 * bigger or smaller, so the sticker's border is made of arcs too, computed here rather than traced from
 * a mesh: smooth at any zoom, and exactly the same distance from the cut all along it.
 *
 * Everything below works with unit directions from the dome's centre; distances are angles.
 */

import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import { BODY_BALLS } from '../body';
import { CUT_SPHERES } from '../geometry';
import type { PieceShape } from '../pieces';

/** The directions within `angle` of `pole`. The outside of a disc is the disc round the opposite pole. */
interface Cap {
  readonly pole: Vec3;
  readonly angle: number;
}

/** Where the ball (centre, radius) covers the sphere round `c` of radius `R`. */
function capOf(c: Vec3, R: number, center: Vec3, radius: number): Cap {
  const v = sub(center, c);
  const d = length(v);
  return { pole: scale(v, 1 / d), angle: Math.acos((R * R + d * d - radius * radius) / (2 * R * d)) };
}
const outsideOf = (k: Cap): Cap => ({ pole: scale(k.pole, -1), angle: Math.PI - k.angle });

/** An arc of a cap's border, anticlockwise seen from outside, so the cap lies on its left. */
interface Arc {
  readonly cap: Cap;
  readonly u: Vec3;
  readonly w: Vec3;
  readonly from: number;
  readonly to: number;
}

function pointOn(a: Arc, t: number): Vec3 {
  const s = Math.sin(a.cap.angle);
  return add(scale(a.cap.pole, Math.cos(a.cap.angle)), add(scale(a.u, s * Math.cos(t)), scale(a.w, s * Math.sin(t))));
}

/** The border arcs of the overlap of all the caps. */
function borderArcs(caps: readonly Cap[]): Arc[] {
  const out: Arc[] = [];
  caps.forEach((cap, i) => {
    const ref: Vec3 = Math.abs(cap.pole[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u = normalize(cross(ref, cap.pole));
    const w = cross(cap.pole, u);
    const whole: Arc = { cap, u, w, from: 0, to: 2 * Math.PI };
    const ends: number[] = [];
    caps.forEach((other, j) => {
      if (j === i) return;
      // cos(angle to other's pole) = a + b cos(t - phase) along this circle
      const a = Math.cos(cap.angle) * dot(cap.pole, other.pole);
      const x = Math.sin(cap.angle) * dot(u, other.pole);
      const y = Math.sin(cap.angle) * dot(w, other.pole);
      const q = (Math.cos(other.angle) - a) / Math.hypot(x, y);
      if (!(Math.abs(q) < 1)) return;
      const phase = Math.atan2(y, x);
      for (const t of [phase - Math.acos(q), phase + Math.acos(q)]) ends.push(((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
    });
    ends.sort((p, q) => p - q);
    ends.forEach((from, k) => {
      const to = k + 1 < ends.length ? ends[k + 1] : ends[0] + 2 * Math.PI;
      if (to - from < 1e-9) return;
      const mid = pointOn(whole, (from + to) / 2);
      if (caps.every((c, j) => j === i || dot(mid, c.pole) > Math.cos(c.angle))) out.push({ cap, u, w, from, to });
    });
  });
  return out;
}

/** The direction `angle` away from `p` towards the unit tangent `t`. */
const step = (p: Vec3, t: Vec3, angle: number): Vec3 => add(scale(p, Math.cos(angle)), scale(t, Math.sin(angle)));

/** The unit tangent at `p` pointing out of the cap. */
function outward(p: Vec3, cap: Cap): Vec3 {
  return normalize(sub(scale(p, dot(p, cap.pole)), cap.pole));
}

export interface OutlineMargins {
  /** Distance along the dome from every cut. */
  readonly cut: number;
  /** Distance along the dome from the ridges to the other faces. */
  readonly ridge: number;
  /** Corner radius. */
  readonly corner: number;
  /** Longest straight step of the outline. */
  readonly step: number;
}

/**
 * The closed outlines, as directions from the dome's centre and anticlockwise seen from outside, of a
 * shape's sticker on `face`: one loop, or three for the frame's corners.
 */
export function stickerOutlines(shape: PieceShape, face: number, m: OutlineMargins): Vec3[][] {
  const { center: c, radius: R } = BODY_BALLS[face];
  // Pull every border in by its margin plus the corner radius, then push the arcs back out by the radius
  // and round the corners with arcs about the corner points.
  const pull = (k: Cap, margin: number): Cap => ({ pole: k.pole, angle: k.angle - (margin + m.corner) / R });
  const cutCap = (k: number) => capOf(c, R, CUT_SPHERES[k].center, CUT_SPHERES[k].radius);
  const caps = [
    ...shape.inside.map((k) => pull(cutCap(k), m.cut)),
    ...shape.outside.map((k) => pull(outsideOf(cutCap(k)), m.cut)),
    ...BODY_BALLS.flatMap((b, f) => (f === face ? [] : [pull(capOf(c, R, b.center, b.radius), m.ridge)])),
  ];
  const rho = m.corner / R;
  const maxStep = m.step / R;

  const left = borderArcs(caps);
  const loops: Vec3[][] = [];
  while (left.length) {
    const loop: Vec3[] = [];
    const first = left.shift()!;
    const start = pointOn(first, first.from);
    let arc = first;
    for (;;) {
      const n = Math.max(2, Math.ceil(((arc.to - arc.from) * Math.sin(arc.cap.angle)) / maxStep));
      for (let i = 0; i <= n; i++) {
        const p = pointOn(arc, arc.from + ((arc.to - arc.from) * i) / n);
        loop.push(step(p, outward(p, arc.cap), rho));
      }
      const corner = pointOn(arc, arc.to);
      const k = left.findIndex((a) => length(sub(pointOn(a, a.from), corner)) < 1e-7);
      const next = k >= 0 ? left[k] : null;
      if (!next && length(sub(start, corner)) > 1e-7) throw new Error('Open sticker outline');
      // Round the corner, from this arc's outward side to the next one's.
      const a = outward(corner, arc.cap);
      const b = outward(corner, (next ?? first).cap);
      const side = cross(corner, a);
      const turn = Math.atan2(dot(b, side), dot(b, a));
      const steps = Math.max(1, Math.ceil(turn / ((8 * Math.PI) / 180)));
      for (let i = 1; i < steps; i++) {
        const t = (turn * i) / steps;
        loop.push(step(corner, add(scale(a, Math.cos(t)), scale(side, Math.sin(t))), rho));
      }
      if (!next) break;
      left.splice(k, 1);
      arc = next;
    }
    loops.push(loop);
  }
  return loops;
}
