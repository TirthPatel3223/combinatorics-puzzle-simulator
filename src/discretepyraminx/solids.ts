/**
 * The pieces as analytic solids in their home pose, for checking (tests and tools): does a point lie inside a piece,
 * sample points of a piece, and the corner points of a piece. They mirror what render/meshes.ts draws (without the
 * small edge rounding), so a collision found here is a collision on screen.
 */
import { polyhedronFromPlanes } from '../puzzle/polyhedron';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../puzzle/vec';
import { BALL_R, CELL_GAP, LOOK, WING_DEPTH } from './config';
import { CELL_HOME, FACE_NORMAL, TIPS, bladePlanes, capOutline, halfShape, octantSigns, wingClipPlane, wingOutline } from './geometry';

export interface Solid {
  readonly kind: 'blade' | 'wing' | 'post' | 'ball';
  contains(p: Vec3): boolean;
  /** A random point of the solid. */
  sample(rnd: () => number): Vec3;
  /** Corner points (for the containment check). */
  readonly corners: readonly Vec3[];
}

/** A convex polygon prism: `outline` (counter-clockwise from outside, plane normal `n`) pushed `depth` along -n. */
function prism(kind: 'wing' | 'post', outline: readonly Vec3[], n: Vec3, depth: number, clip?: { n: Vec3; d: number }): Solid {
  const base = dot(n, outline[0]);
  const inside = (p: Vec3) => {
    if (clip && dot(clip.n, p) > clip.d) return false;
    const h = dot(n, p) - base;
    if (h > 1e-9 || h < -depth) return false;
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i];
      const b = outline[(i + 1) % outline.length];
      if (dot(cross(sub(b, a), sub(p, a)), n) < 0) return false;
    }
    return true;
  };
  const centre = scale(outline.reduce((acc, p) => add(acc, p), [0, 0, 0] as Vec3), 1 / outline.length);
  return {
    kind,
    contains: inside,
    corners: [...outline, ...outline.map((p) => sub(p, scale(n, depth)) as Vec3)],
    sample: (rnd) => {
      // a random point of a random fan triangle, at a random depth (inside the clip)
      for (let tries = 0; tries < 200; tries++) {
        const p = pick(rnd);
        if (!clip || dot(clip.n, p) <= clip.d) return p;
      }
      return pick(rnd);
    },
  };
  function pick(rnd: () => number): Vec3 {
    {
      const i = Math.floor(rnd() * outline.length);
      let u = rnd();
      let v = rnd();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      const a = outline[i];
      const b = outline[(i + 1) % outline.length];
      const q = add(centre, add(scale(sub(a, centre), u), scale(sub(b, centre), v)));
      return sub(q, scale(n, rnd() * depth)) as Vec3;
    }
  }
}

/** The three solids of a half edge in its home pose: blade, wing, wing. */
export function halfSolids(id: number): Solid[] {
  const poly = polyhedronFromPlanes(bladePlanes(id, LOOK.gapHair / 2));
  if (!poly) throw new Error('blade collapsed');
  const blade: Solid = {
    kind: 'blade',
    contains: (p) => poly.planes.every((pl) => dot(pl.n, p) <= pl.d + 1e-9),
    corners: poly.vertices,
    sample: (rnd) => {
      const w = poly.vertices.map(() => -Math.log(1 - rnd()));
      const sum = w.reduce((a, b) => a + b, 0);
      return poly.vertices.reduce((acc, v, i) => add(acc, scale(v, w[i] / sum)), [0, 0, 0] as Vec3);
    },
  };
  const s = halfShape(id);
  return [blade, ...s.wings.map((w, i) => prism('wing', wingOutline(w), w.normal, WING_DEPTH, wingClipPlane(id, i as 0 | 1)))];
}

/** The solids of a core cell in its home octant: the ball octant and, for the four cap cells, the post. */
export function cellSolids(cell: number): Solid[] {
  const home = CELL_HOME.findIndex((c) => c === cell);
  const sg = octantSigns(home);
  const shift = scale(sg, CELL_GAP) as Vec3;
  const inBall = (p: Vec3) => {
    const q = sub(p, shift);
    return q[0] * sg[0] >= 0 && q[1] * sg[1] >= 0 && q[2] * sg[2] >= 0 && length(q) <= BALL_R;
  };
  const ball: Solid = {
    kind: 'ball',
    contains: inBall,
    corners: [],
    sample: (rnd) => {
      for (;;) {
        const q: Vec3 = [rnd() * BALL_R * sg[0], rnd() * BALL_R * sg[1], rnd() * BALL_R * sg[2]];
        if (length(q) <= BALL_R) return add(q, shift);
      }
    },
  };
  const out: Solid[] = [ball];
  if (cell < 4) {
    const tip = TIPS[cell];
    out.push(prism('post', capOutline(tip), FACE_NORMAL[tip], 1 / Math.sqrt(3) - 0.8 * BALL_R));
  }
  return out;
}

/** Unit direction of cube-face axis (for rotations): re-exported for the tests. */
export const unit = normalize;
