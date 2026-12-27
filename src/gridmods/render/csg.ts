/** Rounded bodies for every piece, with their stickers or painted outsides, one mesh each. The flat ones come from rounded.ts. */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Mat3, type Vec3, add, cross, dot, length, mat3Vec, scale, sub } from '../../puzzle/vec';
import { type FilletOptions, type Surface, bodyData, creaseRemovers, findCreases } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { type Surf, frameOf, gap, normalAt, polygonOf, swell, wave } from '../surface';
import { type Model, type Piece, frameOf as blockFrame, wallsOf } from '../model';
import type { Body, Face, Spec, Triple } from '../spec';
import { stickerOutline } from './outline';
import { paintOutside } from './paint';
import { buildRidged } from './ridged';
import { type BuiltPiece, GAP, LIFT, SUNK, buildFlat } from './rounded';

type Keep = <T extends { delete(): void }>(m: T) => T;

const SEGS = 160;

/** The inside of a surface as a solid, large enough to cut any body. */
function solidOf(M: ManifoldToplevel['Manifold'], s: Surf, keep: Keep): Manifold {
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
    const block = keep(keep(M.cube([2 * wide, 2 * wide, 1])).refine(44)).warp((v) => {
      const [x, y] = [v[0] - wide, v[1] - wide];
      const z = v[2] * (wave(s, x, y)[0] + low) - low;
      // Turned over for the opposite side.
      [v[s.k], v[(s.k + 1) % 3], v[(s.k + 2) % 3]] = [s.side * z, s.side * x, y];
    });
    return block;
  }
  if (s.kind === 'outline') return keep(M.extrude([polygonOf(s, 720)], 12)).translate([0, 0, -6]);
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
        if (a.kind === 'wavy' && b.kind === 'wavy') return near(turn(sideOf(a)), sideOf(b)) && a.f.every((x, i) => x === b.f[i]);
        return a.kind === 'cylinder' && b.kind === 'cylinder' && Math.abs(a.r - b.r) < 1e-6 && length(cross(turn(a.a), b.a)) < 1e-6 && length(cross(sub(turn(a.q), b.q), b.a)) < 1e-6;
      };
      const image = (b: Body, h: Face) => b.faces.find((o) => onto(h.s, o.s) && (!h.to || (!!o.to && near(turn(h.to), o.to))));
      // Every face must have one, also where several share a colour.
      if (spec.bodies.some((b) => b.faces.some((h) => !image(b, h)))) return [];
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
function roundedWalls(M: ManifoldToplevel['Manifold'], spec: Spec, { block }: Piece, inner: number | Triple, keep: Keep): { surface: Omit<Surface, 'group'>; solids: { prim: Manifold; away: Manifold | null; floor?: { n: Vec3; d: number } }[] } {
  const open = [0, 1, 2].filter((k) => !Number.isFinite(block.lo[k]) || !Number.isFinite(block.hi[k]));
  const radius = typeof inner === 'number' ? inner : inner[open.length - 1];
  const frame = blockFrame(spec, block.turn);
  const walls = wallsOf(spec, block, GAP).map((w) => ({ ...w, k: frame.findIndex((a) => Math.abs(dot(a, w.n)) > 0.9) }));
  const solids: { prim: Manifold; away: Manifold | null; floor?: { n: Vec3; d: number } }[] = walls.map(({ n, d }) => ({ prim: keep(keep(solidOf(M, { kind: 'plane', n, d }, keep)).asOriginal()), away: null }));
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
    const away = keep(keep(solidOf(M, { kind: 'cylinder', q: at, a: axis, r: radius }, keep)).asOriginal());
    const prim = keep(keep(keep(M.cube([2, 2, 12]).translate([0, 0, -6])).transform([...a.n, 0, ...b.n, 0, ...axis, 0, ...at, 1])).asOriginal());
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
      const prim = keep(keep(solidOf(M, s, keep)).asOriginal());
      prims.set(prim.originalID(), [surfaces.push(surfaceOf(s, 1, outer, surfaces.length)) - 1]);
      solid = solid ? keep(solid.intersect(prim)) : prim;
    };
    faces.forEach(({ s }, i) => {
      if (faces.findIndex((f) => f.s === s) === i) cut(s, true);
    });
    if (skin === 'paint' && look.inner) {
      const { surface, solids } = roundedWalls(M, spec, piece, look.inner, keep);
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

    const data = bodyData(whole.getMesh(), surfaces, prims);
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
          const flat = keep(keep(new wasm.CrossSection([loop], 'NonZero')).extrude(1));
          const laid = keep(
            keep(flat.refineToLength(0.07)).warp((v) => {
              const p = chart.from(v[0], v[1], v[2] > 0.5 ? LIFT : SUNK);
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
