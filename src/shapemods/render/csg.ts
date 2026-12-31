/** Watertight rounded bodies for every piece, with their stickers or painted outsides, one mesh each. */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Mat3, type Vec3, cross, dot, length, mat3Vec, scale, sub } from '../../puzzle/vec';
import { type FilletOptions, type Surface, bodyData, creaseRemovers, findCreases } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { addStickers, edgeOf, fittedFaces } from '../../render/fitted';
import { type Model, type Piece, bodyOf, holeOf } from '../model';
import type { Face } from '../spec';
import { type Surf, frameOf, gap, grown, levelAt, normalAt } from '../surface';
import { stickerShapes } from './outline';
import { paintOutside } from './paint';

export interface BuiltPiece {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  /** The body face, or part of one (parts.ts), whose colour a vertex has, or -1 for the plastic. */
  readonly paint: Int8Array;
  /** Where the stickers start in the indices. */
  readonly stickersFrom: number;
  /** Stickers that came out in more than one part. */
  readonly faults: number;
}

type Keep = <T extends { delete(): void }>(m: T) => T;

/** Half the gap between two pieces. */
export const GAP = 0.003;
const LIFT = 0.004;
const SUNK = -0.006;
const SEGS = 160;

/** The inside of a surface as a solid, large enough to cut any body. */
function solidOf(M: ManifoldToplevel['Manifold'], s: Surf, keep: Keep): Manifold {
  // Facets on the true surface at their middles as much as at their corners.
  const fair = 2 / (1 + Math.cos(Math.PI / SEGS));
  if (s.kind === 'ball') return M.sphere(s.r * fair, s.r > 3 ? 144 : 128).translate([s.c[0], s.c[1], s.c[2]]);
  if (s.kind === 'pillow' || s.kind === 'egg') {
    return keep(M.sphere(1, 176)).warp((v) => {
      const p: Vec3 = [v[0] + s.c[0], v[1] + s.c[1], v[2] + s.c[2]];
      const [n] = levelAt(s, p);
      for (let i = 0; i < 3; i++) v[i] = v[i] / n + s.c[i];
    });
  }
  const [a, at] = s.kind === 'plane' ? [s.n, scale(s.n, s.d)] : [s.a, s.q];
  const [u, w] = frameOf(a);
  const raw = keep(s.kind === 'plane' ? M.cube([12, 12, 6]) : M.cylinder(12, s.r * fair, s.r * fair, SEGS));
  const put = keep(raw.translate(s.kind === 'plane' ? [-6, -6, -6] : [0, 0, -6]));
  return put.transform([...u, 0, ...w, 0, ...a, 0, ...at, 1]);
}

const surfaceOf = (s: Surf, sign: number, outer: boolean, group: number): Surface => ({
  kind: s.kind,
  g: (p) => sign * gap(s, p),
  n: (p) => scale(normalAt(s, p), sign),
  outer,
  group,
});

export function buildPieces(wasm: ManifoldToplevel, model: Model, pieces: readonly Piece[], fillet = true): BuiltPiece[] {
  const { Manifold: M } = wasm;
  return scoped((keep) => {
    interface Whole {
      readonly solid: Manifold;
      readonly surfaces: Surface[];
      readonly prims: Map<number, readonly number[]>;
    }
    const wholes = new Map<string, Whole>();
    /** The uncut body; the pieces of a sunken circle come from a lower one. */
    const wholeOf = (body: readonly Face[]): Whole => {
      const key = body.map((f) => (f.s.kind === 'plane' ? f.s.d : 0)).join();
      let it = wholes.get(key);
      if (it) return it;
      const surfaces: Surface[] = [];
      const prims = new Map<number, readonly number[]>();
      let solid: Manifold | null = null;
      body.forEach((f, i) => {
        const prim = keep(keep(solidOf(M, f.s, keep)).asOriginal());
        surfaces.push(surfaceOf(f.s, 1, true, i));
        prims.set(prim.originalID(), [i]);
        solid = solid ? keep(solid.intersect(prim)) : prim;
      });
      wholes.set(key, (it = { solid: solid!, surfaces, prims }));
      return it;
    };
    // A piece that is another one turned round is not built again.
    const same = symmetries(model);
    const done: { readonly piece: Piece; readonly built: BuiltPiece }[] = [];
    return pieces.map((piece) => {
      for (const d of done) {
        const by = same.find((q) => d.piece.sides.every((side, i) => q.cuts[i][1] * side === piece.sides[q.cuts[i][0]]));
        if (by && (d.piece === model.core) === (piece === model.core)) return turned(d.built, by);
      }
      const { solid, surfaces, prims } = wholeOf(bodyOf(model.spec, piece));
      const built = buildPiece(wasm, model, piece, solid, surfaces, prims, fillet);
      done.push({ piece, built });
      return built;
    });
  });
}

interface Symmetry {
  readonly m: Mat3;
  /** Where each face of the body goes. */
  readonly faces: readonly number[];
  /** Where each cut goes, and -1 where its sides change places. */
  readonly cuts: readonly (readonly [number, 1 | -1])[];
}

/** 1 if m takes a to b, -1 if it takes it to the other side of the same plane, else 0. */
function onto(m: Mat3, a: Surf, b: Surf): 1 | -1 | 0 {
  const near = (x: Vec3, y: Vec3) => length(sub(x, y)) < 1e-6;
  if (a.kind === 'plane' && b.kind === 'plane') {
    const n = mat3Vec(m, a.n);
    return near(n, b.n) && Math.abs(a.d - b.d) < 1e-6 ? 1 : near(n, scale(b.n, -1)) && Math.abs(a.d + b.d) < 1e-6 ? -1 : 0;
  }
  return a.kind === 'ball' && b.kind === 'ball' && Math.abs(a.r - b.r) < 1e-6 && near(mat3Vec(m, a.c), b.c) ? 1 : 0;
}

/** The rotations of a cube that leave the body and all its cuts as they are. */
function symmetries({ spec }: Model): Symmetry[] {
  if (spec.cuts.some((c) => c.within)) return [];
  const axes: Vec3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  return axes.flatMap((x) =>
    axes.flatMap((y): Symmetry[] => {
      if (dot(x, y)) return [];
      const z = cross(x, y);
      const m: Mat3 = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
      const faces = spec.body.map((f) => spec.body.findIndex((g) => onto(m, f.s, g.s) === 1));
      const cuts = spec.cuts.map((c): [number, 1 | -1] => {
        const j = spec.cuts.findIndex((e) => onto(m, c.s, e.s));
        return [j, j < 0 ? 1 : (onto(m, c.s, spec.cuts[j].s) as 1 | -1)];
      });
      return faces.includes(-1) || cuts.some(([j]) => j < 0) ? [] : [{ m, faces, cuts }];
    }),
  );
}

function turned(b: BuiltPiece, { m, faces }: Symmetry): BuiltPiece {
  const turn = (v: Float32Array) => {
    const out = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 3) out.set(mat3Vec(m, [v[i], v[i + 1], v[i + 2]]), i);
    return out;
  };
  return { ...b, positions: turn(b.positions), normals: turn(b.normals), paint: b.paint.map((f) => (f < 0 ? f : faces[f])) };
}

function buildPiece(wasm: ManifoldToplevel, model: Model, piece: Piece, whole: Manifold, bodySurfaces: readonly Surface[], bodyPrims: ReadonlyMap<number, readonly number[]>, fillet: boolean): BuiltPiece {
  const { spec } = model;
  const { look } = spec;
  const { Manifold: M } = wasm;
  return scoped((keep) => {
    const surfaces = [...bodySurfaces];
    const prims = new Map(bodyPrims);
    let solid = whole;
    spec.cuts.forEach((c, i) => {
      const side = piece.sides[i];
      if (!side) return;
      const s = grown(c.s, side * GAP);
      const prim = keep(keep(solidOf(M, s, keep)).asOriginal());
      prims.set(prim.originalID(), [surfaces.push(surfaceOf(s, -side, false, surfaces.length)) - 1]);
      solid = keep(side < 0 ? solid.intersect(prim) : solid.subtract(prim));
    });
    const hole = holeOf(model.spec, piece);
    if (hole) {
      const prim = keep(keep(solidOf(M, hole, keep)).asOriginal());
      prims.set(prim.originalID(), [surfaces.push(surfaceOf(hole, -1, false, surfaces.length)) - 1]);
      solid = keep(solid.subtract(prim));
    }
    if (fillet) {
      const opts: FilletOptions = { outerRadius: look.round, innerRadius: look.inner ?? 0.008, step: 0.04, arcStep: Math.PI / 6, maxReach: look.skin ? undefined : look.border * 0.62, maxTurn: Math.PI / 12 };
      const ridge: FilletOptions = { ...opts, outerRadius: look.ridge ?? look.round };
      const removers = findCreases(solid.getMesh(), surfaces, prims).flatMap((c) =>
        creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, {
          ...(surfaces[c.a].outer && surfaces[c.b].outer ? ridge : opts),
          // A straight crease needs no profiles between its ends.
          step: surfaces[c.a].kind === 'plane' && surfaces[c.b].kind === 'plane' ? 0.4 : 0.08,
        }).map(keep),
      );
      if (removers.length) solid = keep(M.difference([solid, ...removers]));
    }
    // Specks the rounding tool leaves at sharp tips.
    const parts = solid.decompose().map(keep);
    if (parts.length > 1) solid = parts.reduce((a, b) => (b.volume() > a.volume() ? b : a));

    const data = bodyData(solid.getMesh(), surfaces, prims);
    const { positions, normals, paint, indices } =
      look.skin === 'paint'
        ? paintOutside(model, piece, data)
        : { positions: [...data.positions], normals: [...data.normals], paint: new Array<number>(data.positions.length / 3).fill(-1), indices: [...data.indices] };
    const stickersFrom = indices.length;
    let faults = 0;
    if (look.silver && piece !== model.core) {
      const faces = bodyOf(model.spec, piece);
      const cut = [...model.spec.cuts.flatMap((c, i): [Surf, number][] => (piece.sides[i] ? [[c.s, piece.sides[i]]] : [])), ...(hole ? [[hole, 1] as [Surf, number]] : [])];
      const fitted = fittedFaces(faces.map(({ s }, i) => ({ s, paint: i })), gap, normalAt).map((f) =>
        f.plane ? f : { ...f, edge: edgeOf(faces[f.index!].s, [...faces.flatMap((o, i): [Surf, number][] => (i === f.index ? [] : [[o.s, -1]])), ...cut], gap, normalAt, look) });
      addStickers(wasm, { positions, normals, paint, indices }, data, fitted, look);
    } else if (!look.skin && piece !== model.core) {
      for (const { chart, loops, paint: face } of piece.faces.flatMap((f) => stickerShapes(wasm, model, piece, f))) {
        if (loops.length > 1) faults++;
        for (const loop of loops) {
          if (chart.s.kind === 'plane') {
            const base = paint.length;
            const n = normalAt(chart.s, [0, 0, 0]);
            // The rim of a sticker is thinner than a pixel; shaded like the top its edge does not glint.
            for (const h of [LIFT, SUNK]) for (const [x, y] of loop) (positions.push(...chart.from(x, y, h)), normals.push(...n), paint.push(face));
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
            keep(flat.refineToLength(chart.s.r > 2 ? 0.11 : 0.07)).warp((v) => {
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
            paint.push(face);
          }
          for (const t of mesh.triVerts) indices.push(base + t);
        }
      }
    }
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices), paint: new Int8Array(paint), stickersFrom, faults };
  });
}
