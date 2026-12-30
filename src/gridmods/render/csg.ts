/** Rounded bodies for every piece, with their stickers or painted outsides, one mesh each. The flat ones come from rounded.ts. */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Mat3, type Vec3, add, cross, dot, length, mat3Vec, normalize, scale, sub } from '../../puzzle/vec';
import { type FilletOptions, type Surface, bodyData, creaseRemovers, findCreases } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { type Height, type Roof, type Scoop, type Surf, across, dip, frameOf, gap, normalAt, heightOf, polygonOf, swell, wave } from '../surface';
import { type Model, type Piece, frameOf as turnedAxes, wallsOf } from '../model';
import type { Body, Face, Spec, Triple } from '../spec';
import { stickerOutline } from './outline';
import { paintOutside } from './paint';
import { buildRidged } from './ridged';
import { type BuiltPiece, GAP, LIFT, SUNK, buildFlat } from './rounded';

type Keep = <T extends { delete(): void }>(m: T) => T;

const SEGS = 160;

/** A star plate one unit thick to either side, a little larger than the star, whose triangles end where the roof's slopes meet. */
function roofMesh({ Mesh }: ManifoldToplevel, s: Roof): InstanceType<ManifoldToplevel['Mesh']> {
  const at: number[] = [0, 0];
  const put = (r: number, turn: number) => at.push(r * Math.sin(turn), r * Math.cos(turn)) / 2 - 1;
  const ray = Math.PI / 5;
  // Where the long slope reaches the flat middle.
  const flat = s.tip - (s.cap - s.atTip) / s.slope;
  const rays = Array.from({ length: 10 }, (_, i) => (i % 2 ? [flat / Math.cos(ray), s.inner, s.notch * 1.08] : [flat, s.tip, s.tip * 1.05]).map((r) => put(r, i * ray)));
  const top = rays.flatMap(([a, b, c], i) => {
    // Clockwise in turn is clockwise seen from the front, so the lists are written the other way round.
    const [d, e, f] = rays[(i + 1) % 10];
    return [[0, d, a], [a, e, b], [a, d, e], ...(i % 2 ? [[b, e, c], [c, e, f]] : [[b, e, f], [b, f, c]])];
  });
  const n = at.length / 2;
  const edge = rays.map((r) => r[2]);
  const tris = [...top, ...top.map(([a, b, c]) => [a + n, c + n, b + n]), ...edge.flatMap((a, i) => [[a, edge[(i + 1) % 10], a + n], [edge[(i + 1) % 10], edge[(i + 1) % 10] + n, a + n]])];
  const verts = [1, -1].flatMap((z) => Array.from({ length: n }, (_, i) => [at[2 * i], at[2 * i + 1], z]).flat());
  return new Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(tris.flat()) });
}

/** What a hollow strip takes away: rows of points across the edge, joined into a tube that reaches out of the cube. */
function scoopMesh({ Mesh }: ManifoldToplevel, s: Scoop): InstanceType<ManifoldToplevel['Mesh']> {
  const [rows, fine, out, end] = [64, 16, 0.3, 1.03];
  const verts: number[] = [];
  const m = fine + 4;
  for (let i = 0; i <= rows; i++) {
    const along = (2 * i * end) / rows - end;
    const [x, y] = [dip(s.r, along)[0], dip(s.r, -along)[0]];
    const ring: [number, number][] = Array.from({ length: fine + 1 }, (_, j) => {
      const t = (1 - Math.cos((j * Math.PI) / fine)) / 2;
      return [x * across(s.dent, t), y * t];
    });
    ring.push([-out, y], [-out, -out], [x, -out]);
    for (const [du, dw] of ring) verts.push(...add(s.at, add(scale(s.a, along), add(scale(s.u, 1 - du), scale(s.w, 1 - dw)))));
  }
  const tris: number[] = [];
  const at = (i: number, j: number) => i * m + (j % m);
  for (let i = 0; i < rows; i++) for (let j = 0; j < m; j++) tris.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
  // The ends, as fans from the outer corner, from which every point of the ring is seen.
  const hub = fine + 2;
  for (let j = 0; j < m; j++) {
    const k = (j + 1) % m;
    if (j !== hub && k !== hub) tris.push(at(0, hub), at(0, j), at(0, k), at(rows, hub), at(rows, k), at(rows, j));
  }
  // Which way round depends on the frame: outwards for a, u, w right-handed.
  for (let i = 0; i < tris.length; i += 3) [tris[i + 1], tris[i + 2]] = [tris[i + 2], tris[i + 1]];
  return new Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(tris) });
}

/** Whether a hollow strip takes anything away from a piece: its blocks lie along the edges. */
function meets(s: Scoop, spec: Spec, { block }: Piece): boolean {
  const reach = (n: Vec3): number => {
    const k = spec.axes.findIndex((a) => Math.abs(dot(a, n)) > 0.9);
    return (dot(spec.axes[k], n) > 0 ? block.hi[k] : -block.lo[k]) - dot(n, s.at);
  };
  const [from, to] = [Math.max(-1, -reach(scale(s.a, -1))), Math.min(1, reach(s.a))];
  for (let i = 0; i <= 16; i++) {
    const along = from + ((to - from) * i) / 16;
    if (reach(s.u) > 1 - dip(s.r, along)[0] - 0.01 && reach(s.w) > 1 - dip(s.r, -along)[0] - 0.01) return true;
  }
  return false;
}

/** The grid of a side of its own height, in cells each way. */
const FINE_SIDE = 96;

/**
 * The solid under a side of its own height, on a fine grid: only the top needs triangles, which creases ask to be small.
 * Grid points near a fold move onto it, so that the fold runs along edges instead of through triangles.
 * Laid out along z and then turned to its axis, like the wavy sides.
 */
function reliefMesh({ Mesh }: ManifoldToplevel, k: number, side: number, at: Height, fold: Height | undefined, low: number, wide: number): InstanceType<ManifoldToplevel['Mesh']> {
  const n = FINE_SIDE;
  const verts: number[] = [];
  const put = (x: number, y: number, z: number) => {
    const v = [0, 0, 0];
    [v[k], v[(k + 1) % 3], v[(k + 2) % 3]] = [side * z, side * x, y];
    verts.push(...v);
    return verts.length / 3 - 1;
  };
  const along = (i: number) => wide * ((2 * i) / n - 1);
  const high = (x: number, y: number) => at(side * x, y);
  const onFold = (x: number, y: number): [number, number] => {
    if (!fold) return [x, y];
    const f = (a: number, b: number) => fold(side * a, b);
    const [e, value] = [1e-5, f(x, y)];
    const [du, dv] = [(f(x + e, y) - f(x - e, y)) / (2 * e), (f(x, y + e) - f(x, y - e)) / (2 * e)];
    const to = value / Math.max(1e-6, du * du + dv * dv);
    // Less than half a cell, so that no cell turns over.
    return Math.abs(to) * Math.hypot(du, dv) < (0.9 * wide) / n ? [x - to * du, y - to * dv] : [x, y];
  };
  const spots: (readonly [number, number])[] = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) spots.push(i && j && i < n && j < n ? onFold(along(i), along(j)) : [along(i), along(j)]);
  const heights = spots.map(([x, y]) => high(x, y));
  spots.forEach(([x, y], i) => put(x, y, heights[i]));
  const top = (i: number, j: number) => j * (n + 1) + i;
  const tris: number[] = [];
  const turns = (a: number, b: number, c: number) => (spots[b][0] - spots[a][0]) * (spots[c][1] - spots[a][1]) - (spots[b][1] - spots[a][1]) * (spots[c][0] - spots[a][0]) > 1e-9;
  /** How far the line between two corners is from the surface at its middle. */
  const off = (a: number, b: number) => Math.abs((heights[a] + heights[b]) / 2 - high((spots[a][0] + spots[b][0]) / 2, (spots[a][1] + spots[b][1]) / 2));
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      // Each cell is split along the diagonal that follows the surface better: the other would saw along a crease.
      const [a, b, c, d] = [top(i, j), top(i + 1, j), top(i + 1, j + 1), top(i, j + 1)];
      const first = turns(a, b, c) && turns(a, c, d) && (off(a, c) <= off(b, d) || !turns(a, b, d) || !turns(b, c, d));
      if (first) tris.push(a, b, c, a, c, d);
      else tris.push(a, b, d, b, c, d);
    }
  }
  // Round the rim, counter-clockwise, down to a flat bottom.
  const rim = [0, 1, 2, 3].flatMap((e) => Array.from({ length: n }, (_, i): [number, number] => [[i, 0], [n, i], [n - i, n], [0, n - i]][e] as [number, number]));
  const down = rim.map(([i, j]) => put(along(i), along(j), -low));
  const middle = put(0, 0, -low);
  rim.forEach(([i, j], r) => {
    const s = (r + 1) % rim.length;
    const [a, b] = [top(i, j), top(...rim[s])];
    tris.push(down[r], down[s], b, down[r], b, a, middle, down[s], down[r]);
  });
  return new Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: new Uint32Array(tris) });
}

/**
 * The normals beside a fold, each taken a little way into its own triangle: at a point of the fold itself the surface has
 * two, and a fold would be shaded as a saw.
 */
function sharpFolds(data: ReturnType<typeof bodyData>, faces: readonly { readonly s: Surf }[]): ReturnType<typeof bodyData> {
  const sides = [...new Set(faces.map((f) => f.s))].flatMap((s) => (s.kind === 'wavy' && s.fold ? [{ s, fold: s.fold }] : []));
  if (!sides.length) return data;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const seen = new Map<string, number>();
  const point = (i: number): Vec3 => [data.positions[3 * i], data.positions[3 * i + 1], data.positions[3 * i + 2]];
  for (let t = 0; t < data.indices.length; t += 3) {
    const corners = [data.indices[t], data.indices[t + 1], data.indices[t + 2]];
    const ps = corners.map(point);
    const middle: Vec3 = [(ps[0][0] + ps[1][0] + ps[2][0]) / 3, (ps[0][1] + ps[1][1] + ps[2][1]) / 3, (ps[0][2] + ps[1][2] + ps[2][2]) / 3];
    const on = sides.find(({ s }) => Math.abs(gap(s, middle)) < 0.006);
    corners.forEach((i, c) => {
      const p = ps[c];
      let normal: Vec3 = [data.normals[3 * i], data.normals[3 * i + 1], data.normals[3 * i + 2]];
      if (on) {
        const { s, fold } = on;
        const near = Math.abs(fold(p[(s.k + 1) % 3], p[(s.k + 2) % 3])) < 2.5 / FINE_SIDE;
        const inward: Vec3 = [p[0] + 0.3 * (middle[0] - p[0]), p[1] + 0.3 * (middle[1] - p[1]), p[2] + 0.3 * (middle[2] - p[2])];
        const own = near ? normalAt(s, inward) : normal;
        // Only where it is the same side of the body that the triangle lies on.
        if (dot(own, normal) > 0.2) normal = own;
      }
      const key = [...p, ...normal].map((x) => Math.round(x * 1e5)).join();
      let at = seen.get(key);
      if (at === undefined) {
        seen.set(key, (at = positions.length / 3));
        positions.push(...p);
        normals.push(...normal);
      }
      indices.push(at);
    });
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), indices: Uint32Array.from(indices) };
}

const reliefs = new WeakMap<Surf, Manifold>();

/** The inside of a surface as a solid, large enough to cut any body. */
function solidOf(wasm: ManifoldToplevel, s: Surf, keep: Keep): Manifold {
  const { Manifold: M } = wasm;
  // Facets on the true surface at their middles as much as at their corners.
  const fair = 2 / (1 + Math.cos(Math.PI / SEGS));
  if (s.kind === 'ball') return M.sphere(s.r * fair, s.r > 3 ? 144 : 128).translate([s.c[0], s.c[1], s.c[2]]);
  if (s.kind === 'puffed') {
    return keep(M.sphere(1, 176)).warp((v) => {
      const { f } = swell(s, [v[0], v[1], v[2]]);
      for (let i = 0; i < 3; i++) v[i] *= fair / f;
    });
  }
  if (s.kind === 'ridged') throw new Error('Ridged balls are built by ridged.ts');
  if (s.kind === 'wavy') {
    const [low, wide] = [1.2, 1.25];
    if (s.at) {
      // A side with a height of its own: too slow to make for every piece, so made once and copied out.
      let made = reliefs.get(s);
      if (!made) reliefs.set(s, (made = new M(reliefMesh(wasm, s.k, s.side, s.at, s.fold, low, wide))));
      return made.translate([0, 0, 0]);
    }
    const block = keep(keep(M.cube([2 * wide, 2 * wide, 1])).refine(44)).warp((v) => {
      const [x, y] = [v[0] - wide, v[1] - wide];
      const z = v[2] * (wave(s, s.side * x, y)[0] + low) - low;
      // Turned over for the opposite side.
      [v[s.k], v[(s.k + 1) % 3], v[(s.k + 2) % 3]] = [s.side * z, s.side * x, y];
    });
    // The caller owns what is returned.
    return block;
  }
  if (s.kind === 'scoop') return keep(M.cube([12, 12, 12], true)).subtract(keep(new M(scoopMesh(wasm, s))));
  if (s.kind === 'outline') return keep(M.extrude([polygonOf(s, 720)], 12)).translate([0, 0, -6]);
  if (s.kind === 'roof') return keep(keep(new M(roofMesh(wasm, s))).refineToLength(0.07)).warp((v) => void (v[2] *= heightOf(s, v[0], v[1])));
  if (s.kind === 'bend') {
    const e = s.e ?? s.d;
    const arc = Array.from({ length: 49 }, (_, i): [number, number] => [s.d - s.r + s.r * Math.cos((i * Math.PI) / 96), e - s.r + s.r * Math.sin((i * Math.PI) / 96)]);
    return keep(keep(M.extrude([[[-6, -6], [s.d, -6], ...arc, [-6, e]]], 12)).translate([0, 0, -6])).transform([...s.u, 0, ...s.w, 0, ...cross(s.u, s.w), 0, 0, 0, 0, 1]);
  }
  if (s.kind === 'region') throw new Error('A region only splits a face');
  const [a, at] = s.kind === 'plane' ? [s.n, scale(s.n, s.d)] : [s.a, s.q];
  const [u, w] = frameOf(a);
  const raw = keep(s.kind === 'plane' ? M.cube([12, 12, 6]) : M.cylinder(12, s.r * fair, s.r * fair, SEGS));
  const put = keep(raw.translate(s.kind === 'plane' ? [-6, -6, -6] : [0, 0, -6]));
  return put.transform([...u, 0, ...w, 0, ...a, 0, ...at, 1]);
}

const surfaceOf = (s: Surf, sign: number, outer: boolean, group: number): Surface => ({
  kind: s.kind === 'plane' || s.kind === 'cylinder' ? s.kind : 'ball',
  g: (p) => sign * gap(s, p),
  n: (p) => scale(normalAt(s, p), sign),
  outer,
  group,
});

/** The mechanism's box of a piece with all its edges rounded alike: one smooth surface. Open sides reach far outside. */
function cellOf({ Manifold: M }: ManifoldToplevel, { spec }: Model, block: Piece['block'], r: number, group: number, keep: Keep): { readonly solid: Manifold; readonly surface: Surface } {
  const axes = turnedAxes(spec, block.turn);
  const lo = block.lo.map((v) => (Number.isFinite(v) ? v + GAP : -5));
  const hi = block.hi.map((v) => (Number.isFinite(v) ? v - GAP : 5));
  const mid = lo.map((v, k) => (v + hi[k]) / 2);
  const half = lo.map((v, k) => (hi[k] - v) / 2 - r);
  const out = (v: readonly number[]): Vec3 => axes.reduce((s, a, k): Vec3 => add(s, scale(a, v[k])), [0, 0, 0] as Vec3);
  const near = (p: Vec3) => axes.map((a, k) => {
    const v = dot(a, p) - mid[k];
    return { over: Math.abs(v) - half[k], sign: v < 0 ? -1 : 1 };
  });
  const ball = keep(M.sphere(r, 64));
  const balls = [1, -1].flatMap((x) => [1, -1].flatMap((y) => [1, -1].map((z) => keep(ball.translate(out([mid[0] + x * half[0], mid[1] + y * half[1], mid[2] + z * half[2]]))))));
  const surface: Surface = {
    kind: 'ball',
    g: (p) => {
      const q = near(p).map((c) => c.over);
      return Math.hypot(...q.map((v) => Math.max(0, v))) + Math.min(0, Math.max(...q)) - r;
    },
    n: (p) => {
      const q = near(p);
      const most = Math.max(...q.map((c) => c.over));
      return normalize(out(q.map((c) => c.sign * (most > 0 ? Math.max(0, c.over) : c.over === most ? 1 : 0))));
    },
    outer: false,
    group,
  };
  return { solid: M.hull(balls), surface };
}

/** Builds pieces one after another; the caller may pause between two. */
export function* pieceBuilder(wasm: ManifoldToplevel, model: Model, pieces: readonly Piece[]): Generator<BuiltPiece> {
  const same = symmetries(model);
  const done: { readonly piece: Piece; readonly built: BuiltPiece }[] = [];
  for (const piece of pieces) {
    if (!piece.curved) {
      yield buildFlat(model.spec, piece);
      continue;
    }
    if (model.spec.bodies[piece.block.body].foot) {
      yield buildRidged(model.spec, piece);
      continue;
    }
    // A piece that is another one turned round is not built again.
    const twin = done.flatMap((d) => {
      const by = same.find((q) => d.piece.block.body === piece.block.body && moved(q, d.piece, piece));
      return by ? [turned(d.built, by, d.piece.block.body)] : [];
    })[0];
    const built = twin ?? buildCurved(wasm, model, piece);
    if (!twin) done.push({ piece, built });
    yield built;
  }
}

const sideOf = (s: Extract<Surf, { kind: 'wavy' }>): Vec3 => [0, 1, 2].map((k) => (k === s.k ? s.side : 0)) as unknown as Vec3;

interface Symmetry {
  readonly m: Mat3;
  /** For each axis, the axis it goes to and whether it is turned over. */
  readonly to: readonly (readonly [number, 1 | -1])[];
  /** For each body and colour, the colour it takes. */
  readonly colors: readonly ReadonlyMap<number, number>[];
}

function moved({ to }: Symmetry, from: Piece, piece: Piece): boolean {
  const a = from.block;
  const b = piece.block;
  const eq = (x: number, y: number) => x === y || Math.abs(x - y) < 1e-6;
  return !a.turn && !b.turn && to.every(([k, s], i) => (s > 0 ? eq(b.lo[k], a.lo[i]) && eq(b.hi[k], a.hi[i]) : eq(b.lo[k], -a.hi[i]) && eq(b.hi[k], -a.lo[i])));
}

/** The rotations of the mechanism that leave every body as it is. */
function symmetries({ spec }: Model): Symmetry[] {
  if (spec.bodies.some((b) => b.faces.some((f) => f.only && !f.to))) return [];
  const { axes } = spec;
  const signed = [0, 1, 2].flatMap((k) => ([1, -1] as const).map((s) => [k, s] as const));
  const near = (x: Vec3, y: Vec3) => length(sub(x, y)) < 1e-6;
  return signed.flatMap((x) =>
    signed.flatMap((y): Symmetry[] => {
      if (x[0] === y[0]) return [];
      const v = (q: readonly [number, 1 | -1]) => scale(axes[q[0]], q[1]);
      const w = cross(v(x), v(y));
      const z = signed.find((q) => near(v(q), w))!;
      const rows = [v(x), v(y), w];
      const turn = (p: Vec3): Vec3 => rows.reduce((sum, r, i): Vec3 => add(sum, scale(r, dot(axes[i], p))), [0, 0, 0] as Vec3);
      const [e, f, g] = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec3[]).map(turn);
      const m: Mat3 = [e[0], f[0], g[0], e[1], f[1], g[1], e[2], f[2], g[2]];
      const onto = (a: Surf, b: Surf): boolean => {
        if (a.kind === 'plane' && b.kind === 'plane') return near(turn(a.n), b.n) && Math.abs(a.d - b.d) < 1e-6;
        if (a.kind === 'ball' && b.kind === 'ball') return near(turn(a.c), b.c) && Math.abs(a.r - b.r) < 1e-6;
        if (a.kind === 'puffed' && b.kind === 'puffed') return a.m === b.m && a.ball === b.ball && a.n.every((n) => b.n.some((o) => near(turn(n), o)));
        if (a.kind === 'bend' && b.kind === 'bend') return a.d === b.d && a.r === b.r && a.e === undefined && b.e === undefined && [[b.u, b.w], [b.w, b.u]].some(([u, w]) => near(turn(a.u), u) && near(turn(a.w), w));
        if (a.kind === 'wavy' && b.kind === 'wavy') return near(turn(sideOf(a)), sideOf(b)) && a.f.every((x, i) => x === b.f[i]);
        return a.kind === 'cylinder' && b.kind === 'cylinder' && Math.abs(a.r - b.r) < 1e-6 && length(cross(turn(a.a), b.a)) < 1e-6 && length(cross(sub(turn(a.q), b.q), b.a)) < 1e-6;
      };
      const parts = (h: Face, o: Face) => (h.only ?? []).every((p) => (o.only ?? []).some((q) => onto(p, q)));
      const image = (b: Body, h: Face) => b.faces.find((o) => onto(h.s, o.s) && (!h.to || (!!o.to && near(turn(h.to), o.to) && parts(h, o))));
      // Every face must have one, also where several share a colour.
      if (spec.bodies.some((b) => b.faces.some((h) => !image(b, h)))) return [];
      // Two sides in one colour must stay in one colour.
      if (spec.bodies.some((b) => b.faces.some((h) => b.faces.some((o) => o.color === h.color && image(b, o)!.color !== image(b, h)!.color)))) return [];
      return [{ m, to: [x, y, z], colors: spec.bodies.map((b) => new Map(b.faces.map((h) => [h.color, image(b, h)!.color]))) }];
    }),
  );
}

function turned(b: BuiltPiece, { m, colors }: Symmetry, body: number): BuiltPiece {
  const turn = (v: Float32Array) => {
    const out = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 3) out.set(mat3Vec(m, [v[i], v[i + 1], v[i + 2]]), i);
    return out;
  };
  return { ...b, positions: turn(b.positions), normals: turn(b.normals), paint: b.paint.map((c) => (c < 0 ? c : colors[body].get(c)!)) };
}

/** How deep a rounded edge goes, in radii and at least: further in the pieces close up, so that nothing shows through between them. */
const ROUND_DEPTH = [1.5, 0.15] as const;

/**
 * The walls of a painted piece with a rounded edge where two of them come out at a face, as one smooth surface: with a
 * surface for each wall the rounding along the faces would run on past the places where the walls bend.
 */
function roundedWalls(wasm: ManifoldToplevel, spec: Spec, { block }: Piece, crossing: number | Triple, keep: Keep): { surface: Omit<Surface, 'group'>; solids: { prim: Manifold; away: Manifold | null; floor?: { n: Vec3; d: number } }[] } {
  const open = [0, 1, 2].filter((k) => !Number.isFinite(block.lo[k]) || !Number.isFinite(block.hi[k]));
  const radius = typeof crossing === 'number' ? crossing : crossing[open.length - 1];
  const frame = turnedAxes(spec, block.turn);
  const walls = wallsOf(spec, block, GAP).map((w) => ({ ...w, k: frame.findIndex((a) => Math.abs(dot(a, w.n)) > 0.9) }));
  const solids: { prim: Manifold; away: Manifold | null; floor?: { n: Vec3; d: number } }[] = walls.map(({ n, d }) => ({ prim: keep(keep(solidOf(wasm, { kind: 'plane', n, d }, keep)).asOriginal()), away: null }));
  const { faces } = spec.bodies[block.body];
  /** A flat floor under the place where the edge between two walls comes out. */
  const floorOf = (a: { n: Vec3; d: number }, b: { n: Vec3; d: number }, k: number) => {
    const up = Number.isFinite(block.hi[k]) ? -1 : 1;
    const n = scale(frame[k], up);
    const foot = add(scale(a.n, a.d), scale(b.n, b.d));
    let [lo, hi] = [up > 0 ? block.lo[k] : -block.hi[k], 3];
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (faces.some((f) => gap(f.s, add(foot, scale(n, mid))) > 0)) hi = mid;
      else lo = mid;
    }
    return { n, d: lo - Math.max(ROUND_DEPTH[0] * radius, ROUND_DEPTH[1]) };
  };
  const pairs = walls.flatMap((a) => walls.flatMap((b) => (a.k < b.k && open.includes(3 - a.k - b.k) ? [[a, b, floorOf(a, b, 3 - a.k - b.k)] as const] : [])));
  for (const [a, b, floor] of pairs) {
    const axis = cross(a.n, b.n);
    const at = add(scale(a.n, a.d - radius), scale(b.n, b.d - radius));
    const away = keep(keep(solidOf(wasm, { kind: 'cylinder', q: at, a: axis, r: radius }, keep)).asOriginal());
    const prim = keep(keep(keep(wasm.Manifold.cube([2, 2, 12]).translate([0, 0, -6])).transform([...a.n, 0, ...b.n, 0, ...axis, 0, ...at, 1])).asOriginal());
    solids.push({ prim: keep(keep(prim.trimByPlane([...floor.n], floor.d)).asOriginal()), away, floor });
  }
  /** The wall or rounded edge that a point is the least inside of. */
  const nearest = (p: Vec3): { g: number; n: Vec3 } => {
    let best = { g: -Infinity, n: walls[0].n };
    for (const w of walls) {
      const g = dot(w.n, p) - w.d;
      if (g > best.g) best = { g, n: w.n };
    }
    for (const [a, b, floor] of pairs) {
      if (dot(floor.n, p) < floor.d - 1e-6) continue;
      const [x, y] = [dot(a.n, p) - a.d + radius, dot(b.n, p) - b.d + radius];
      if (x <= 0 || y <= 0) continue;
      const l = Math.hypot(x, y);
      if (l - radius > best.g) best = { g: l - radius, n: add(scale(a.n, x / l), scale(b.n, y / l)) };
    }
    return best;
  };
  return { surface: { kind: 'walls', outer: false, g: (p) => nearest(p).g, n: (p) => nearest(p).n }, solids };
}

function buildCurved(wasm: ManifoldToplevel, model: Model, piece: Piece): BuiltPiece {
  const { spec } = model;
  const { look } = spec;
  const { faces } = spec.bodies[piece.block.body];
  const skin = spec.bodies[piece.block.body].skin ?? look.skin;
  const { Manifold: M } = wasm;
  return scoped((keep) => {
    const surfaces: Surface[] = [];
    const prims = new Map<number, readonly number[]>();
    let solid: Manifold | null = null;
    const cut = (s: Surf, outer: boolean) => {
      const prim = keep(keep(solidOf(wasm, s, keep)).asOriginal());
      // Sides with heights of their own make one group: they cross each other at next to no angle, which leaves nothing to round.
      prims.set(prim.originalID(), [surfaces.push(surfaceOf(s, 1, outer, s.kind === 'wavy' && s.at ? -1 : surfaces.length)) - 1]);
      solid = solid ? keep(solid.intersect(prim)) : prim;
    };
    faces.forEach(({ s }, i) => {
      if (s.kind === 'scoop' && !meets(s, spec, piece)) return;
      if (faces.findIndex((f) => f.s === s) === i) cut(s, true);
    });
    if (look.cross) {
      const open = [...piece.block.lo, ...piece.block.hi].filter((v) => !Number.isFinite(v)).length;
      const cell = cellOf(wasm, model, piece.block, look.cross[Math.min(open, 3) - 1], surfaces.length, keep);
      const prim = keep(keep(cell.solid).asOriginal());
      prims.set(prim.originalID(), [surfaces.push(cell.surface) - 1]);
      solid = keep(solid!.intersect(prim));
    } else if (skin === 'paint' && look.crossing) {
      const { surface, solids } = roundedWalls(wasm, spec, piece, look.crossing, keep);
      const id = surfaces.push({ ...surface, group: surfaces.length }) - 1;
      for (const { prim, away, floor } of solids) {
        prims.set(prim.originalID(), floor ? [id, surfaces.push({ ...surfaceOf({ kind: 'plane', ...floor }, 1, false, 0), group: surfaces[id].group }) - 1] : [id]);
        if (away) prims.set(away.originalID(), [id]);
        solid = keep(away ? solid!.subtract(keep(prim.subtract(away))) : solid!.intersect(prim));
      }
    } else for (const w of wallsOf(spec, piece.block, GAP)) cut({ kind: 'plane', ...w }, false);
    let whole = solid!;
    {
      const opts: FilletOptions = { outerRadius: look.round, innerRadius: 0.008, step: 0.04, arcStep: Math.PI / 6, maxReach: skin === 'paint' ? undefined : look.border * 0.62, maxTurn: Math.PI / 12 };
      const removers = findCreases(whole.getMesh(), surfaces, prims).flatMap((c) =>
        creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, {
          ...opts,
          // A straight crease needs no profiles between its ends.
          step: surfaces[c.a].kind === 'plane' && surfaces[c.b].kind === 'plane' ? 0.4 : 0.08,
        }).map(keep),
      );
      if (removers.length) whole = keep(M.difference([whole, ...removers]));
    }
    // Specks the rounding tool leaves at sharp tips.
    const parts = whole.decompose().map(keep);
    if (parts.length > 1) whole = parts.reduce((a, b) => (b.volume() > a.volume() ? b : a));

    const data = sharpFolds(bodyData(whole.getMesh(), surfaces, prims), faces);
    const { positions, normals, paint, indices } =
      skin === 'paint'
        ? paintOutside(model, piece, data)
        : { positions: [...data.positions], normals: [...data.normals], paint: new Array<number>(data.positions.length / 3).fill(-1), indices: [...data.indices] };
    const stickersFrom = indices.length;
    let faults = 0;
    if (skin !== 'paint') {
      for (const face of piece.faces) {
        const { chart, loops } = stickerOutline(wasm, model, piece, face);
        const { color } = faces[face];
        if (loops.length !== 1) faults++;
        for (const loop of loops) {
          if (chart.s.kind === 'plane') {
            const base = paint.length;
            const n = normalAt(chart.s, [0, 0, 0]);
            // The rim of a sticker is thinner than a pixel; shaded like the top its edge does not glint.
            for (const h of [LIFT, SUNK]) for (const [x, y] of loop) (positions.push(...chart.from(x, y, h)), normals.push(...n), paint.push(color));
            for (const t of wasm.triangulate([loop])) indices.push(base + t[0], base + t[1], base + t[2]);
            const m = loop.length;
            for (let i = 0; i < m; i++) {
              const j = (i + 1) % m;
              indices.push(base + i, base + m + i, base + m + j, base + i, base + m + j, base + j);
            }
            continue;
          }
          // A flat plate, divided finely and laid on the curved face.
          // The outline comes in steps far finer than it bends.
          const flat = keep(keep(keep(new wasm.CrossSection([loop], 'NonZero')).simplify(0.0008)).extrude(0.06));
          const laid = keep(
            keep(flat.refineToLength(0.07)).warp((v) => {
              const p = chart.from(v[0], v[1], v[2] > 0.03 ? LIFT : SUNK);
              [v[0], v[1], v[2]] = p;
            }),
          );
          const mesh = laid.getMesh();
          const base = paint.length;
          for (let i = 0; i < mesh.vertProperties.length; i += mesh.numProp) {
            const p: Vec3 = [mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]];
            positions.push(...p);
            normals.push(...normalAt(chart.s, p));
            paint.push(color);
          }
          for (const t of mesh.triVerts) indices.push(base + t);
        }
      }
    }
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices), paint: new Int8Array(paint), stickersFrom, faults };
  });
}
