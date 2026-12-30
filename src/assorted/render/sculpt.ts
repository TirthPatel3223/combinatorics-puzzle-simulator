/** Pieces of a sculpted shell cut by the three middle planes: the outside is a height over a ball, laid on a grid in each eighth. */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Vec3, add, cross, dot, length, normalize, scale, sub } from '../../puzzle/vec';
import type { Piece } from '../model';
import { scoped } from '../../render/manifold';
import type { Leaf, Sculpt } from '../spec';
import { UNIT } from '../../render/geometryFile';
import { type BuiltPiece, GAP, INK } from './csg';

/** Radius of the edges beside a cut. */
const ROUND = 0.016;
/** The small cube the shell is glued to, half as long as this from the middle. */
const CORE = 0.5;
const AROUND = 14;
/** Shades that make one band, see `banded`. */
const BAND = 4;
/** Enough to tell two normals apart in a stored file (geometryFile.ts), a tenth of a degree. */
const NUDGE = 1.2 / UNIT;

/**
 * `npm run bake` thins the triangles out by shape and shading and does not look at the paint: on a smooth shell it would smear the picture.
 * It does keep the edges where two surfaces meet. So the shell is taken apart into bands of about the same shade: beside each other their
 * vertices lie in the same places but have normals that differ a hair.
 */
function banded(positions: number[], normals: number[], paint: number[], indices: number[], shades: number): void {
  const of = (p: number) => (p < INK ? -1 : p < INK + shades ? Math.floor((p - INK) / BAND) : p);
  const band = new Map<number, number>();
  const copies = new Map<string, number>();
  for (let t = 0; t < indices.length; t += 3) {
    const own = [0, 1, 2].map((k) => of(paint[indices[t + k]])).sort((a, b) => a - b)[1];
    for (let k = t; k < t + 3; k++) {
      const v = indices[k];
      if (!band.has(v)) band.set(v, own);
      if (band.get(v) === own) continue;
      const key = `${v},${own}`;
      let to = copies.get(key);
      if (to === undefined) {
        copies.set(key, (to = paint.length));
        const n = normals.slice(3 * v, 3 * v + 3);
        const least = [0, 1, 2].reduce((a, b) => (Math.abs(n[b]) < Math.abs(n[a]) ? b : a));
        n[least] += NUDGE * (own < band.get(v)! ? -1 : 1);
        normals.push(...normalize(n as unknown as Vec3));
        positions.push(positions[3 * v], positions[3 * v + 1], positions[3 * v + 2]);
        paint.push(paint[v]);
        band.set(to, own);
      }
      indices[k] = to;
    }
  }
}
/** A black ball under the shell, whole across the cuts: what shows in the gaps between the eighths, instead of the daylight behind. */
const LINER = 0.895;
const LINER_STEPS = 16;

/** From 0 at the cut to 1, with more steps beside the cut, where the edge is rounded. */
const spaced = (steps: number): number[] => Array.from({ length: steps + 1 }, (_, i) => {
  const near = [0, 0.0015, 0.005, 0.01, 0.017];
  return i < near.length ? near[i] : near[4] + ((1 - near[4]) * (i - 4)) / (steps - 4);
});

/** The plates as solids, all of them trimmed to one eighth and joined. */
function leavesOn(wasm: ManifoldToplevel, leaves: readonly Leaf[], signs: Vec3, ball: number, put: (p: Vec3, n: Vec3, color: number) => number, wall: number, indices: number[]): void {
  const { Manifold: M, Mesh } = wasm;
  scoped((keep) => {
    const owner = new Map<number, Leaf>();
    const here = leaves.flatMap((leaf): Manifold[] => {
      const all = [...leaf.top, ...leaf.under];
      if ([0, 1, 2].some((a) => all.every((row) => row.every((p) => p[a] * signs[a] < GAP)))) return [];
      const [rows, columns] = [leaf.top.length, leaf.top[0].length];
      const at = (under: boolean, i: number, j: number) => ((under ? rows : 0) + i) * columns + j;
      const tris: number[] = [];
      const quad = (a: number, b: number, c: number, d: number) => tris.push(a, b, c, a, c, d);
      for (let i = 0; i + 1 < rows; i++) {
        for (let j = 0; j + 1 < columns; j++) {
          quad(at(false, i, j), at(false, i + 1, j), at(false, i + 1, j + 1), at(false, i, j + 1));
          quad(at(true, i, j), at(true, i, j + 1), at(true, i + 1, j + 1), at(true, i + 1, j));
        }
        quad(at(false, i, 0), at(true, i, 0), at(true, i + 1, 0), at(false, i + 1, 0));
        quad(at(false, i, columns - 1), at(false, i + 1, columns - 1), at(true, i + 1, columns - 1), at(true, i, columns - 1));
      }
      for (let j = 0; j + 1 < columns; j++) {
        quad(at(false, 0, j), at(false, 0, j + 1), at(true, 0, j + 1), at(true, 0, j));
        quad(at(false, rows - 1, j), at(true, rows - 1, j), at(true, rows - 1, j + 1), at(false, rows - 1, j + 1));
      }
      const mesh = new Mesh({ numProp: 3, vertProperties: Float32Array.from(all.flat(2)), triVerts: Uint32Array.from(tris) });
      mesh.merge();
      let solid = keep(M.ofMesh(mesh));
      // Which way round the grid runs depends on the map.
      if (solid.volume() < 0) {
        for (let k = 0; k < tris.length; k += 3) [tris[k], tris[k + 1]] = [tris[k + 1], tris[k]];
        const back = new Mesh({ numProp: 3, vertProperties: Float32Array.from(all.flat(2)), triVerts: Uint32Array.from(tris) });
        back.merge();
        solid = keep(M.ofMesh(back));
      }
      solid = keep(solid.asOriginal());
      owner.set(solid.originalID(), leaf);
      return [solid];
    });
    if (!here.length) return;
    let whole = keep(M.union(here));
    whole = keep(whole.subtract(keep(M.sphere(ball - 0.002, 96))));
    // Shifted by the gap when put: here the cuts are where they are drawn.
    signs.forEach((s, a) => (whole = keep(whole.trimByPlane([0, 1, 2].map((x) => (x === a ? s : 0)) as [number, number, number], 0))));
    const mesh = keep(whole.calculateNormals(0, 40)).getMesh();
    const { numProp, vertProperties: v, triVerts, runIndex, runOriginalID } = mesh;
    for (let run = 0; run < runOriginalID.length; run++) {
      const leaf = owner.get(runOriginalID[run]);
      const index = new Map<number, number>();
      for (let k = runIndex[run]; k < runIndex[run + 1]; k++) {
        const i = triVerts[k];
        let to = index.get(i);
        if (to === undefined) {
          const [p, n]: Vec3[] = [[v[i * numProp], v[i * numProp + 1], v[i * numProp + 2]], [v[i * numProp + 3], v[i * numProp + 4], v[i * numProp + 5]]];
          index.set(i, (to = put(p, n, leaf && dot(n, p) > 0.1 ? leaf.color(p) : wall)));
        }
        indices.push(to);
      }
    }
  });
}

export const sculptPieces = (wasm: ManifoldToplevel, sculpt: Sculpt, pieces: readonly Piece[]): BuiltPiece[] => pieces.map((p) => sculptPiece(wasm, sculpt, p));

function sculptPiece(wasm: ManifoldToplevel, sculpt: Sculpt, piece: Piece): BuiltPiece {
  const { steps: STEPS } = sculpt;
  const SPACED = spaced(STEPS);
  const signs = piece.sides.slice(0, 3) as unknown as Vec3;
  const positions: number[] = [];
  const normals: number[] = [];
  const paint: number[] = [];
  const indices: number[] = [];
  const shift = scale(signs, GAP);
  const put = (p: Vec3, n: Vec3, color: number): number => {
    positions.push(...add(p, shift));
    normals.push(...n);
    paint.push(color < 0 ? -1 : INK + color);
    return paint.length - 1;
  };
  /** A triangle that faces the way its corners' normals do. */
  const face = (a: number, b: number, c: number) => {
    const at = (i: number): Vec3 => [positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]];
    const n = cross(sub(at(b), at(a)), sub(at(c), at(a)));
    if (length(n) < 1e-12) return;
    const out = [a, b, c].reduce((s, i) => s + n[0] * normals[3 * i] + n[1] * normals[3 * i + 1] + n[2] * normals[3 * i + 2], 0);
    indices.push(...(out > 0 ? [a, b, c] : [a, c, b]));
  };
  /** The outside in a direction, drawn in where it runs into a cut. */
  const radius = (d: Vec3): number => {
    const r = sculpt.at(d).r;
    let least = r;
    for (const x of d) {
      const t = 1 - Math.min(1, Math.abs(x) / ROUND);
      if (t > 0) least = Math.min(least, r - ROUND * (1 - Math.sqrt(1 - t * t)));
    }
    return least;
  };
  const tilt = 2e-3;
  const normalOf = (d: Vec3, r: number): Vec3 => {
    const u = normalize(cross(d, Math.abs(d[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0]));
    const w = cross(d, u);
    const slope = (v: Vec3) => (radius(normalize(add(d, scale(v, tilt)))) - radius(normalize(add(d, scale(v, -tilt))))) / (2 * tilt);
    return normalize(sub(scale(d, r), add(scale(u, slope(u)), scale(w, slope(w)))));
  };
  for (let k = 0; k < 3; k++) {
    const [i, j] = [(k + 1) % 3, (k + 2) % 3];
    const grid = SPACED.map((a) =>
      SPACED.map((b) => {
        const q = [0, 0, 0];
        [q[k], q[i], q[j]] = [signs[k], signs[i] * a, signs[j] * b];
        const d = normalize(q as unknown as Vec3);
        const r = radius(d);
        return put(scale(d, r), normalOf(d, r), sculpt.at(d).color);
      }),
    );
    for (let a = 0; a < STEPS; a++) {
      for (let b = 0; b < STEPS; b++) {
        face(grid[a][b], grid[a + 1][b], grid[a + 1][b + 1]);
        face(grid[a][b], grid[a + 1][b + 1], grid[a][b + 1]);
      }
    }
    const liner = Array.from({ length: LINER_STEPS + 1 }, (_, a) =>
      Array.from({ length: LINER_STEPS + 1 }, (_, b) => {
        const q = [0, 0, 0];
        [q[k], q[i], q[j]] = [signs[k], (signs[i] * a) / LINER_STEPS, (signs[j] * b) / LINER_STEPS];
        const d = normalize(q as unknown as Vec3);
        return put(sub(scale(d, LINER), shift), d, -1);
      }),
    );
    for (let a = 0; a < LINER_STEPS; a++) {
      for (let b = 0; b < LINER_STEPS; b++) {
        face(liner[a][b], liner[a + 1][b], liner[a + 1][b + 1]);
        face(liner[a][b], liner[a + 1][b + 1], liner[a][b + 1]);
      }
    }
    // The flat wall on the cut across axis k: the small black cube in the middle, the shell's own colour round it.
    const n: Vec3 = [0, 0, 0].map((_, x) => (x === k ? -signs[k] : 0)) as unknown as Vec3;
    const rim: Vec3[] = [];
    for (let s = 0; s <= 2 * STEPS; s++) {
      const q = [0, 0, 0];
      [q[i], q[j]] = s <= STEPS ? [signs[i], signs[j] * SPACED[s]] : [signs[i] * SPACED[2 * STEPS - s], signs[j]];
      const d = normalize(q as unknown as Vec3);
      rim.push(scale(d, radius(d)));
    }
    const middle = put([0, 0, 0], n, -1);
    const rows = rim.map((p) => {
      const small = scale(p, CORE / Math.max(...p.map(Math.abs)));
      return [put(small, n, -1), put(small, n, sculpt.wall), put(p, n, sculpt.wall)];
    });
    rows.slice(1).forEach((q, s) => {
      const o = rows[s];
      face(middle, o[0], q[0]);
      face(o[1], o[2], q[2]);
      face(o[1], q[2], q[1]);
    });
  }
  if (sculpt.leaves) leavesOn(wasm, sculpt.leaves, signs, sculpt.at(signs).r, put, sculpt.wall, indices);
  for (const tube of sculpt.tubes) if (tube.path.every((p) => p.every((x, a) => x * signs[a] > 0))) addTube(tube);
  function addTube({ path, r, color }: Sculpt['tubes'][number]): void {
    let side: Vec3 = normalize(cross(sub(path[1], path[0]), [0.3, 0.2, 0.9]));
    /** Half-round ends: more rings, closer together and smaller. */
    const along = path.map((p, i) => ({ p, t: normalize(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)])), r: r[i], lean: 0 }));
    const cap = (end: (typeof along)[number], way: number) => [30, 55, 75, 88].map((a) => ({ ...end, p: add(end.p, scale(end.t, way * end.r * Math.sin((a * Math.PI) / 180))), r: end.r * Math.cos((a * Math.PI) / 180), lean: way * Math.tan((a * Math.PI) / 180) }));
    const rings = [...cap(along[0], -1).reverse(), ...along, ...cap(along[along.length - 1], 1)].map(({ p, t, r: wide, lean }) => {
      side = normalize(sub(side, scale(t, dot(side, t))));
      const up = cross(t, side);
      return Array.from({ length: AROUND }, (_, a) => {
        const o = add(scale(side, Math.cos((2 * Math.PI * a) / AROUND)), scale(up, Math.sin((2 * Math.PI * a) / AROUND)));
        return put(add(p, scale(o, wide)), normalize(add(o, scale(t, lean))), color);
      });
    });
    rings.slice(1).forEach((q, s) => q.forEach((_, a) => {
      const [o, b] = [rings[s], (a + 1) % AROUND];
      face(o[a], q[a], q[b]);
      face(o[a], q[b], o[b]);
    }));
    for (const end of [rings[0], rings[rings.length - 1]]) for (let a = 2; a < AROUND; a++) face(end[0], end[a - 1], end[a]);
  }
  banded(positions, normals, paint, indices, sculpt.shades);
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices), paint: new Int16Array(paint), stickersFrom: indices.length, faults: 0 };
}
