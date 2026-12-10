/**
 * Points covering the surface of each piece shape, for the legality test: where does a turned piece
 * reach, measured from a cut sphere's centre? Every wall is a sphere or a cube face, so the points
 * are exact; their spacing only limits how shallow a crossing can be seen.
 */

import { type Vec3, cross, dot, normalize, scale, sub } from '../puzzle/vec';
import { CUT_RADIUS, SAMPLE_SPACING } from './config';
import { FACE_NORMAL, sphereCenter } from './geometry';
import { type PieceShape, SHAPES } from './pieces';

export interface ShapeSamples {
  /** x,y,z triples. */
  readonly pts: Float64Array;
  readonly count: number;
  /** Bounding sphere of the samples. */
  readonly center: Vec3;
  readonly radius: number;
}

const ON = 1e-9;

type Surface =
  | { readonly kind: 'ball'; readonly center: Vec3; readonly inside: boolean }
  | { readonly kind: 'face'; readonly normal: Vec3 };

function surfacesOf(s: PieceShape): Surface[] {
  return [
    ...s.inside.map((k): Surface => ({ kind: 'ball', center: sphereCenter(k), inside: true })),
    ...s.outside.map((k): Surface => ({ kind: 'ball', center: sphereCenter(k), inside: false })),
    ...s.faces.map((f): Surface => ({ kind: 'face', normal: FACE_NORMAL[f] })),
  ];
}

/** Two unit vectors that complete `a` to an orthonormal basis. */
function basis(a: Vec3): [Vec3, Vec3] {
  const ref: Vec3 = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = normalize(cross(ref, a));
  return [u, cross(a, u)];
}

/** Where the surfaces' intersection is a circle: centre, unit normal, radius. */
function circleOf(a: Surface, b: Surface): { c: Vec3; n: Vec3; r: number } | null {
  if (a.kind === 'ball' && b.kind === 'ball') {
    const mid: Vec3 = scale([a.center[0] + b.center[0], a.center[1] + b.center[1], a.center[2] + b.center[2]], 0.5);
    const d = sub(b.center, a.center);
    const half2 = dot(d, d) / 4;
    if (half2 >= CUT_RADIUS * CUT_RADIUS) return null;
    return { c: mid, n: normalize(d), r: Math.sqrt(CUT_RADIUS * CUT_RADIUS - half2) };
  }
  const ball = a.kind === 'ball' ? a : b.kind === 'ball' ? b : null;
  const face = a.kind === 'face' ? a : b.kind === 'face' ? b : null;
  if (!ball || !face) return null;
  const h = dot(ball.center, face.normal) - 1;
  if (Math.abs(h) >= CUT_RADIUS) return null;
  return { c: sub(ball.center, scale(face.normal, h)), n: face.normal, r: Math.sqrt(CUT_RADIUS * CUT_RADIUS - h * h) };
}

export function sampleShape(s: PieceShape, spacing = SAMPLE_SPACING): ShapeSamples {
  const surfaces = surfacesOf(s);
  const out: number[] = [];
  const keep = (x: number, y: number, z: number): void => {
    if (Math.abs(x) > 1 + ON || Math.abs(y) > 1 + ON || Math.abs(z) > 1 + ON) return;
    for (const f of surfaces) {
      if (f.kind !== 'ball') continue;
      const d = Math.hypot(x - f.center[0], y - f.center[1], z - f.center[2]) - CUT_RADIUS;
      if (f.inside ? d > ON : d < -ON) return;
    }
    out.push(x, y, z);
  };

  // Surfaces.
  for (const f of surfaces) {
    if (f.kind === 'face') {
      const [u, w] = basis(f.normal);
      const n = Math.ceil(2 / spacing);
      for (let i = 0; i <= n; i++) {
        for (let j = 0; j <= n; j++) {
          const p = -1 + (2 * i) / n;
          const q = -1 + (2 * j) / n;
          keep(
            f.normal[0] + p * u[0] + q * w[0],
            f.normal[1] + p * u[1] + q * w[1],
            f.normal[2] + p * u[2] + q * w[2],
          );
        }
      }
    } else {
      // Rings about the line to the cube's centre, which is where the sphere is inside the cube.
      const a = normalize(scale(f.center, -1));
      const [u, w] = basis(a);
      const rings = Math.ceil((Math.PI * CUT_RADIUS) / spacing);
      for (let i = 0; i <= rings; i++) {
        const theta = (Math.PI * i) / rings;
        const radius = CUT_RADIUS * Math.sin(theta);
        const along = CUT_RADIUS * Math.cos(theta);
        const n = Math.max(1, Math.ceil((2 * Math.PI * radius) / spacing));
        for (let j = 0; j < n; j++) {
          const t = (2 * Math.PI * (j + 0.618 * i)) / n;
          const cu = radius * Math.cos(t);
          const cw = radius * Math.sin(t);
          keep(
            f.center[0] + along * a[0] + cu * u[0] + cw * w[0],
            f.center[1] + along * a[1] + cu * u[1] + cw * w[1],
            f.center[2] + along * a[2] + cu * u[2] + cw * w[2],
          );
        }
      }
    }
  }

  // Edges, twice as dense: the farthest and nearest points of a piece are usually on them.
  for (let i = 0; i < surfaces.length; i++) {
    for (let j = i + 1; j < surfaces.length; j++) {
      const a = surfaces[i];
      const b = surfaces[j];
      if (a.kind === 'face' && b.kind === 'face') {
        // A cube edge.
        const dir = cross(a.normal, b.normal);
        const n = Math.ceil(4 / spacing);
        for (let k = 0; k <= n; k++) {
          const t = -1 + (2 * k) / n;
          keep(
            a.normal[0] + b.normal[0] + t * dir[0],
            a.normal[1] + b.normal[1] + t * dir[1],
            a.normal[2] + b.normal[2] + t * dir[2],
          );
        }
        continue;
      }
      const circle = circleOf(a, b);
      if (!circle) continue;
      const [u, w] = basis(circle.n);
      const n = Math.ceil((4 * Math.PI * circle.r) / spacing);
      for (let k = 0; k < n; k++) {
        const t = (2 * Math.PI * k) / n;
        const cu = circle.r * Math.cos(t);
        const cw = circle.r * Math.sin(t);
        keep(
          circle.c[0] + cu * u[0] + cw * w[0],
          circle.c[1] + cu * u[1] + cw * w[1],
          circle.c[2] + cu * u[2] + cw * w[2],
        );
      }
    }
  }

  const pts = Float64Array.from(out);
  const count = pts.length / 3;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < count; i++) {
    cx += pts[3 * i];
    cy += pts[3 * i + 1];
    cz += pts[3 * i + 2];
  }
  const center: Vec3 = [cx / count, cy / count, cz / count];
  let radius = 0;
  for (let i = 0; i < count; i++) {
    radius = Math.max(radius, Math.hypot(pts[3 * i] - center[0], pts[3 * i + 1] - center[1], pts[3 * i + 2] - center[2]));
  }
  return { pts, count, center, radius };
}

let cache: readonly ShapeSamples[] | null = null;

/** The samples of all six shapes (built on first use). */
export function shapeSamples(): readonly ShapeSamples[] {
  return (cache ??= SHAPES.map((s) => sampleShape(s)));
}
