/** Watertight rounded bodies for every piece, with their stickers or painted outsides, one mesh each. */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Mat3, type Vec3, length, mat3Vec, scale, sub } from '../../puzzle/vec';
import { type FilletOptions, type Surface, bodyData, creaseRemovers, findCreases } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import type { Model, Piece } from '../model';
import { type Surf, frameOf, gap, grown, normalAt } from '../surface';
import { stickerOutlines } from './outline';
import { paintOutside } from './paint';

export interface BuiltPiece {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  /** The body face whose colour a vertex has, INK + a colour, STAR, or -1 for the plastic. */
  readonly paint: Int8Array;
  /** Where the stickers start in the indices. */
  readonly stickersFrom: number;
  /** Stickers that came out in more than one part. */
  readonly faults: number;
}

type Keep = <T extends { delete(): void }>(m: T) => T;

export const INK = 64;
export const STAR = 127;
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
  if (s.kind === 'lathe') {
    const { line } = s;
    const moved = line.map((p, i): [number, number] => {
      const [q, r] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      const l = Math.hypot(r[0] - q[0], r[1] - q[1]);
      return [i ? p[0] - (s.by * (r[1] - q[1])) / l : 0, p[1] + (s.by * (r[0] - q[0])) / l];
    });
    const last = moved[moved.length - 1];
    const [u, w] = frameOf(s.a);
    return keep(M.revolve([[...moved, [last[0], -6], [0, -6]].reverse() as [number, number][]], SEGS)).transform([...u, 0, ...w, 0, ...s.a, 0, 0, 0, 0, 1]);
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
  const { body } = model.spec;
  return scoped((keep) => {
    const surfaces: Surface[] = [];
    const prims = new Map<number, readonly number[]>();
    /** The body a little smaller, for the mechanism behind the slits. */
    const sunk = () => {
      let all: Manifold | null = null;
      body.forEach((f, i) => {
        const s = grown(f.s, -(model.spec.star?.depth ?? 0));
        const prim = keep(keep(solidOf(M, s, keep)).asOriginal());
        surfaces.push(surfaceOf(s, 1, true, body.length + 100 + i));
        prims.set(prim.originalID(), [surfaces.length - 1]);
        all = all ? keep(all.intersect(prim)) : prim;
      });
      return all!;
    };
    let whole: Manifold | null = null;
    body.forEach((f, i) => {
      const prim = keep(keep(solidOf(M, f.s, keep)).asOriginal());
      surfaces.push(surfaceOf(f.s, 1, true, i));
      prims.set(prim.originalID(), [i]);
      whole = whole ? keep(whole.intersect(prim)) : prim;
    });
    // A piece that is another one turned round is not built again.
    const same = symmetries(model);
    const done: { readonly piece: Piece; readonly built: BuiltPiece }[] = [];
    return pieces.map((piece) => {
      if (piece !== model.core) {
        for (const d of done) {
          const by = d.piece.spots.length ? same.find(({ m }) => d.piece.spots.slice(0, 12).every(({ p }) => model.sidesOf(mat3Vec(m, p))?.every((x, i) => x === piece.sides[i]))) : undefined;
          if (by) return turned(d.built, by);
        }
      }
      const built = buildPiece(wasm, model, piece, piece.star ? sunk() : whole!, surfaces, prims, fillet);
      done.push({ piece, built });
      return built;
    });
  });
}

interface Symmetry {
  readonly m: Mat3;
  /** Where each face of the body goes. */
  readonly faces: readonly number[];
}

/** Whether m takes a face to another. */
function onto(m: Mat3, a: Surf, b: Surf): boolean {
  const near = (x: Vec3, y: Vec3) => length(sub(x, y)) < 1e-6;
  if (a.kind === 'plane' && b.kind === 'plane') return near(mat3Vec(m, a.n), b.n) && Math.abs(a.d - b.d) < 1e-6;
  return a.kind === 'ball' && b.kind === 'ball' && Math.abs(a.r - b.r) < 1e-6 && near(mat3Vec(m, a.c), b.c);
}

/** The rotations of the solid that share pieces' shapes; none where a face has more than one colour. */
function symmetries({ spec }: Model): Symmetry[] {
  if (spec.ink) return [];
  return spec.group.map((m) => ({ m, faces: spec.body.map((f) => spec.body.findIndex((g) => onto(m, f.s, g.s))) }));
}

function turned(b: BuiltPiece, { m, faces }: Symmetry): BuiltPiece {
  const turn = (v: Float32Array) => {
    const out = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 3) out.set(mat3Vec(m, [v[i], v[i + 1], v[i + 2]]), i);
    return out;
  };
  return { ...b, positions: turn(b.positions), normals: turn(b.normals), paint: b.paint.map((f) => (f < 0 || f >= INK ? f : faces[f])) };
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
      // The mechanism in the open slits reaches a little under the rounded edges beside them.
      const s = grown(c.s, side * (piece.star ? -0.03 : GAP));
      const prim = keep(keep(solidOf(M, s, keep)).asOriginal());
      prims.set(prim.originalID(), [surfaces.push(surfaceOf(s, -side, false, surfaces.length)) - 1]);
      solid = keep(side < 0 ? solid.intersect(prim) : solid.subtract(prim));
    });
    if (fillet && !piece.star) {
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
      look.skin === 'paint' && piece !== model.core && !piece.star
        ? paintOutside(model, piece, data)
        : { positions: [...data.positions], normals: [...data.normals], paint: new Array<number>(data.positions.length / 3).fill(piece.star ? STAR : -1), indices: [...data.indices] };
    const stickersFrom = indices.length;
    let faults = 0;
    if (!look.skin && piece !== model.core) {
      for (const face of piece.faces) {
        for (const { chart, loops, tag } of stickerOutlines(wasm, model, piece, face)) {
        if (loops.length > 1) faults++;
        for (const loop of loops) {
          if (chart.s.kind === 'plane') {
            const base = paint.length;
            const n = normalAt(chart.s, [0, 0, 0]);
            // The rim of a sticker is thinner than a pixel; shaded like the top its edge does not glint.
            for (const h of [LIFT, SUNK]) for (const [x, y] of loop) (positions.push(...chart.from(x, y, h)), normals.push(...n), paint.push(tag));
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
            keep(flat.refineToLength((chart.s.kind === 'ball' ? chart.s.r : 1) > 2 ? 0.11 : 0.07)).warp((v) => {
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
            paint.push(tag);
          }
          for (const t of mesh.triVerts) indices.push(base + t);
        }
        }
      }
    }
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices), paint: new Int8Array(paint), stickersFrom, faults };
  });
}
