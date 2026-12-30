/** Watertight rounded bodies for every piece, with their stickers or painted outsides, one mesh each. */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import { type Mat3, type Vec3, cross, dot, length, normalize, add, mat3Vec, scale, sub } from '../../puzzle/vec';
import { type Crease, type FilletOptions, type Surface, bodyData, creaseRemovers, findCreases } from '../../render/fillet';
import { scoped } from '../../render/manifold';
import { addStickers, fittedFaces } from '../../render/fitted';
import { type OwnFace, colourThrough } from '../../render/through';
import type { Model, Piece } from '../model';
import { type Surf, coilRadius, cylinder, frameOf, gap, grown, normalAt, plane } from '../surface';
import { partsOf } from '../body';
import { stickerOutlines } from './outline';
import { paintOutside } from './paint';
import { sculptPieces } from './sculpt';

export interface BuiltPiece {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  /** The body face whose colour a vertex has, INK + a colour, STAR, or -1 for the plastic. */
  readonly paint: Int16Array;
  /** Where the stickers start in the indices. */
  readonly stickersFrom: number;
  /** Stickers that came out in more than one part. */
  readonly faults: number;
}

type Keep = <T extends { delete(): void }>(m: T) => T;

export const INK = 512;
export const STAR = 1023;
const UNTURNED: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** Half the gap between two pieces. */
export const GAP = 0.003;
const LIFT = 0.004;
const SUNK = -0.006;
const SEGS = 160;
/** The directions a round-ended bar is drawn in. */
const BAR = Array.from({ length: 40 }, (_, i) => (2 * Math.PI * (i + 0.5)) / 40);
/** The groups of the holes' surfaces start here. */
const HOLES = 1000;

/** The inside of a surface as a solid, large enough to cut any body. */
function solidOf(wasm: ManifoldToplevel, s: Surf, keep: Keep): Manifold {
  const { Manifold: M } = wasm;
  // Facets on the true surface at their middles as much as at their corners.
  const fair = 2 / (1 + Math.cos(Math.PI / SEGS));
  if (s.kind === 'ball') return M.sphere(s.r * fair, s.r > 3 ? 144 : 128).translate([s.c[0], s.c[1], s.c[2]]);
  if (s.kind === 'join') throw new Error('A join is built from its parts');
  if (s.kind === 'twist') {
    const slab = keep(keep(M.cube([6, 2.6, 0.2])).refineToLength(0.09));
    return slab.warp((v) => {
      const [t, y, back] = [v[0] - 3, v[1] - 1.3, 15 * (v[2] - 0.2)];
      const l = Math.sqrt(2 + 2 * y * y);
      // Across the side, and out of it, at this height.
      const [nx, nz] = [(1 - y) / l, (1 + y) / l];
      const out = (1 + y * y) / l + s.by + back;
      const p = add(scale(s.x, nx * out + nz * t), scale(s.z, nz * out - nx * t));
      [v[0], v[1], v[2]] = [p[0], y + s.up, p[2]];
    });
  }
  if (s.kind === 'bend') {
    const [c, r] = [1 - s.r, s.r + s.by];
    const arc = Array.from({ length: 41 }, (_, i): [number, number] => [c + r * Math.cos((i * Math.PI) / 80), c + r * Math.sin((i * Math.PI) / 80)]);
    const raw = keep(M.extrude([[[-6, -6], [1 + s.by, -6], ...arc, [-6, 1 + s.by]]], 12, 0, 0, [1, 1], true));
    return raw.transform([...s.u, 0, ...s.w, 0, ...cross(s.u, s.w), 0, 0, 0, 0, 1]);
  }
  if (s.kind === 'coil') {
    // A net of rays from the centre, with a wall across the mouth between its first and its last column.
    const [columns, rows] = [240, 96];
    const points: number[] = [0, 0.02, 0, 0, -0.02, 0];
    for (let i = 0; i <= columns; i++) {
      const t = (360 * i) / columns;
      const a = ((s.from - t) * Math.PI) / 180;
      for (let j = 1; j < rows; j++) {
        const e = Math.PI * (0.5 - j / rows);
        const [rho, y] = [Math.cos(e), Math.sin(e)];
        const k = (coilRadius(t) * rho) / (rho * rho + (y / s.tall) ** 2) + s.by;
        points.push(k * rho * Math.sin(a), k * y, k * rho * Math.cos(a));
      }
    }
    const at = (i: number, j: number) => (j === 0 ? 0 : j === rows ? 1 : 1 + i * (rows - 1) + j);
    const triangles: number[] = [];
    for (let i = 0; i <= columns; i++) {
      const next = i === columns ? 0 : i + 1;
      for (let j = 0; j < rows; j++) {
        if (j) triangles.push(at(i, j), at(next, j), at(i, j + 1));
        if (j < rows - 1) triangles.push(at(next, j), at(next, j + 1), at(i, j + 1));
      }
    }
    return new M(new wasm.Mesh({ numProp: 3, vertProperties: new Float32Array(points), triVerts: new Uint32Array(triangles) }));
  }
  if (s.kind === 'lathe') {
    const { line } = s;
    const moved = line.map((p, i): [number, number] => {
      const [q, r] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      const l = Math.hypot(r[0] - q[0], r[1] - q[1]);
      return [i ? p[0] - (s.by * (r[1] - q[1])) / l : 0, p[1] + (s.by * (r[0] - q[0])) / l];
    });
    // The last stretch runs on for ever.
    const [before, end] = [moved[moved.length - 2], moved[moved.length - 1]];
    const on = 4 / Math.hypot(end[0] - before[0], end[1] - before[1]);
    moved.push([end[0] + on * (end[0] - before[0]), end[1] + on * (end[1] - before[1])]);
    // One that rises straight up leaves everything farther out alone.
    if (moved[moved.length - 1][0] < 1.5) moved.push([4, moved[moved.length - 1][1]]);
    const last = moved[moved.length - 1];
    const floor = Math.min(-6, ...moved.map((p) => p[1] - 1));
    const [u, w] = frameOf(s.a);
    return keep(M.revolve([[...moved, [last[0], floor], [0, floor]].reverse() as [number, number][]], SEGS)).transform([...u, 0, ...w, 0, ...s.a, 0, 0, 0, 0, 1]);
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
  const { body, sculpt } = model.spec;
  if (sculpt) return sculptPieces(wasm, sculpt, pieces);
  return scoped((keep) => {
    const surfaces: Surface[] = [];
    const prims = new Map<number, readonly number[]>();
    /** The body a little smaller, for the mechanism behind the slits. */
    const sunk = () => {
      let all: Manifold | null = null;
      body.forEach((f, i) => {
        const s = grown(f.s, -(model.spec.star?.depth ?? 0));
        const prim = keep(keep(solidOf(wasm, s, keep)).asOriginal());
        surfaces.push(surfaceOf(s, 1, true, body.length + 100 + i));
        prims.set(prim.originalID(), [surfaces.length - 1]);
        all = all ? keep(all.intersect(prim)) : prim;
      });
      return all!;
    };
    const blocks = body.map((f, i) => {
      const prim = keep(keep(solidOf(wasm, f.s, keep)).asOriginal());
      surfaces.push(surfaceOf(f.s, 1, true, i));
      prims.set(prim.originalID(), [i]);
      return prim;
    });
    const joined = (isInner: boolean): Manifold | null => partsOf(body, isInner).map((part) => part.map((i) => blocks[i]).reduce((a, b) => keep(a.intersect(b)))).reduce<Manifold | null>((a, b) => (a ? keep(a.add(b)) : b), null);
    /** The space before a surface (-1) or beyond it (1), to be taken away. */
    const hollow = (s: Surf, side: number): Manifold => {
      if (s.kind === 'join') {
        if (side > 0) throw new Error('A hollow is what its parts leave');
        return s.parts.map(([q, own]) => hollow(q, own)).reduce((a, b) => keep(s.all ? a.intersect(b) : a.add(b)));
      }
      const prim = keep(keep(solidOf(wasm, s, keep)).asOriginal());
      surfaces.push(surfaceOf(s, side, false, HOLES + surfaces.length));
      prims.set(prim.originalID(), [surfaces.length - 1]);
      return side < 0 ? prim : keep(keep(M.cube([9, 9, 9], true)).subtract(prim));
    };
    let whole = joined(false);
    const inner = joined(true);
    for (const h of model.spec.holes ?? []) {
      whole = keep(whole!.subtract(hollow(h, -1)));
    }
    // A shell that is no cut itself just makes room for what is inside. Where there are windows, the cuts and those leave the room.
    const { shell, cuts, windows } = model.spec;
    if (shell && !windows && !cuts.some((c) => c.s === shell)) whole = keep(whole!.subtract(hollow(shell, -1)));
    /** The windows in a piece, as solids to take out of it. */
    const windowsIn = (piece: Piece) => (model.spec.windows ?? []).filter(({ at, inner }) => !!piece.inner === !!inner && model.sidesOf(at)?.every((x, i) => x === piece.sides[i])).map(({ s }) => hollow(s, -1));
    // A piece that is another one turned round is not built again.
    const same = symmetries(model);
    const done: { readonly piece: Piece; readonly built: BuiltPiece }[] = [];
    return pieces.map((piece) => {
      if (piece !== model.core) {
        for (const d of done) {
          // Parts inside show no spots; their middle tells, if it lies in them.
          const probes = d.piece.spots.length ? d.piece.spots.slice(0, 12).map(({ p }) => p) : [d.piece.center];
          const isAt = (m: Mat3, to: Piece) => probes.every((p) => model.sidesOf(mat3Vec(m, p))?.every((x, i) => x === to.sides[i]));
          const by = d.piece.faces.length === piece.faces.length && isAt(UNTURNED, d.piece) ? same.find(({ m }) => isAt(m, piece)) : undefined;
          if (by) return inked(model, piece, marked(model, piece, model.spec.ink?.some((c) => c.color !== undefined) && !model.spec.look.skin ? stickered(wasm, model, piece, turned(bodyOnly(d.built), by)) : turned(d.built, by)));
        }
      }
      const built = buildPiece(wasm, model, piece, piece.star ? sunk() : piece.inner ? inner! : whole!, surfaces, prims, fillet, windowsIn(piece));
      done.push({ piece, built });
      return inked(model, piece, marked(model, piece, built));
    });
  });
}

/** Where no line divides a face but the cuts, a whole stickerless piece has the colour of its part of the face. */
function inked(model: Model, piece: Piece, built: BuiltPiece): BuiltPiece {
  const { ink, look } = model.spec;
  if (!ink || !look.through || !look.skin) return built;
  const colors = new Map(piece.spots.map((s) => [s.face, INK + s.color]));
  return { ...built, paint: built.paint.map((f) => colors.get(f) ?? f) };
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
  if (a.kind === 'cylinder' && b.kind === 'cylinder') return Math.abs(a.r - b.r) < 1e-6 && near(mat3Vec(m, a.q), b.q) && Math.abs(dot(mat3Vec(m, a.a), b.a)) > 1 - 1e-9;
  if (a.kind === 'twist' && b.kind === 'twist') {
    if (Math.abs(b.up - m[4] * a.up) > 1e-6) return false;
    // Upside down the twist's right and front change places.
    const [x, z] = m[4] > 0 ? [b.x, b.z] : [b.z, b.x];
    return near(mat3Vec(m, a.x), x) && near(mat3Vec(m, a.z), z);
  }
  if (a.kind === 'bend' && b.kind === 'bend') return Math.abs(a.r - b.r) < 1e-6 && ((near(mat3Vec(m, a.u), b.u) && near(mat3Vec(m, a.w), b.w)) || (near(mat3Vec(m, a.u), b.w) && near(mat3Vec(m, a.w), b.u)));
  return a.kind === 'ball' && b.kind === 'ball' && Math.abs(a.r - b.r) < 1e-6 && near(mat3Vec(m, a.c), b.c);
}

/** The rotations of the solid that share pieces' shapes. */
function symmetries({ spec }: Model): Symmetry[] {
  const { body } = spec;
  // Two parts can share a face, so a whole part must go to a whole part.
  const parts = [...partsOf(body), ...partsOf(body, true)];
  return spec.group.map((m) => {
    const faces = body.map(() => -1);
    for (const part of parts) {
      for (const other of parts) {
        const to = part.map((i) => other.find((j) => !!body[i].inner === !!body[j].inner && onto(m, body[i].s, body[j].s)));
        if (other.length !== part.length || to.includes(undefined)) continue;
        part.forEach((i, k) => (faces[i] = to[k]!));
        break;
      }
    }
    return { m, faces };
  });
}

/** A built piece without its stickers. */
function bodyOnly(b: BuiltPiece): BuiltPiece {
  const indices = b.indices.slice(0, b.stickersFrom);
  const n = indices.reduce((m, i) => Math.max(m, i + 1), 0);
  return { ...b, positions: b.positions.slice(0, 3 * n), normals: b.normals.slice(0, 3 * n), paint: b.paint.slice(0, n), indices, faults: 0 };
}

function turned(b: BuiltPiece, { m, faces }: Symmetry): BuiltPiece {
  const turn = (v: Float32Array) => {
    const out = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 3) out.set(mat3Vec(m, [v[i], v[i + 1], v[i + 2]]), i);
    return out;
  };
  return { ...b, positions: turn(b.positions), normals: turn(b.normals), paint: b.paint.map((f) => (f < 0 || f >= INK ? f : faces[f])) };
}

/** A piece with the bars and discs printed on it. They lie on flat faces, each on the piece whose outside it is on. */
function marked(model: Model, piece: Piece, plain: BuiltPiece): BuiltPiece {
  const { body, marks, dye, colors, look } = model.spec;
  const own = dye && piece.spots.length ? dye(piece.spots[0].p) : -1;
  const built = own < 0 ? plain : { ...plain, paint: plain.paint.map(() => (colors[own] === look.plastic ? -1 : INK + own)) };
  const printed = (marks ?? []).filter((k) => (piece === model.core || k.core ? piece === model.core && k.core : model.sidesOf(scale(k.at, 0.9995))?.every((x, i) => x === piece.sides[i])));
  if (!printed.length) return built;
  const [positions, normals, paint, indices] = [[...built.positions], [...built.normals], [...built.paint], [...built.indices]];
  for (const mark of printed) {
    const face = body.reduce((best, f, i) => (gap(f.s, mark.at) > gap(body[best].s, mark.at) ? i : best), 0);
    const n = mark.up ? cross(mark.dir, mark.up) : normalAt(body[face].s, mark.at);
    const u = normalize(sub(mark.dir, scale(n, dot(mark.dir, n))));
    const w = cross(n, u);
    const base = paint.length;
    const outline = mark.poly ?? BAR.map((t) => [mark.r * Math.cos(t) + (Math.cos(t) > 0 ? mark.half : -mark.half), mark.r * Math.sin(t)] as const);
    const m = outline.length;
    for (const [x, y] of outline) {
      positions.push(...add(add(mark.at, scale(n, LIFT + 0.0012 * (1 + (mark.level ?? 0)))), add(scale(u, x), scale(w, y))));
      normals.push(...n);
      paint.push(mark.color < 0 ? -1 : INK + mark.color);
    }
    for (let i = 2; i < m; i++) indices.push(base, base + i - 1, base + i);
  }
  return { ...built, positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices), paint: new Int16Array(paint) };
}

/** A piece's body with its stickers. */
function stickered(wasm: ManifoldToplevel, model: Model, piece: Piece, bare: BuiltPiece): BuiltPiece {
  return scoped((keep) => {
    const [positions, normals, paint, indices] = [[...bare.positions], [...bare.normals], [...bare.paint], [...bare.indices]];
    let faults = 0;
    const { body, look, colors } = model.spec;
    if (look.silver) addStickers(wasm, { positions, normals, paint, indices }, bare, fittedFaces(body.map(({ s, color }, i) => ({ s, paint: colors[color] ? i : -1 })), gap, normalAt), look);
      for (const face of look.silver ? [] : piece.faces) {
        for (const { chart, loops, tag, level } of stickerOutlines(wasm, model, piece, face)) {
        // A window in a sticker is a loop the other way round.
        if (loops.filter((l) => around(l) > 0).length > 1) faults++;
        if (chart.s.kind === 'plane' && loops.length > 1) {
          const base = paint.length;
          const n = normalAt(chart.s, [0, 0, 0]);
          for (const [x, y] of loops.flat()) (positions.push(...chart.from(x, y, LIFT + 0.0012 * level)), normals.push(...n), paint.push(tag));
          for (const t of wasm.triangulate(loops as [number, number][][])) indices.push(base + t[0], base + t[1], base + t[2]);
          continue;
        }
        const isRim = loops.some((l) => around(l) < 0);
        for (const [k, loop] of loops.entries()) {
          if (chart.s.kind === 'plane') {
            const base = paint.length;
            const n = normalAt(chart.s, [0, 0, 0]);
            // The rim of a sticker is thinner than a pixel; shaded like the top its edge does not glint.
            for (const h of [LIFT + 0.0012 * level, SUNK]) for (const [x, y] of loop) (positions.push(...chart.from(x, y, h)), normals.push(...n), paint.push(tag));
            for (const t of wasm.triangulate([loop])) indices.push(base + t[0], base + t[1], base + t[2]);
            const m = loop.length;
            for (let i = 0; i < m; i++) {
              const j = (i + 1) % m;
              indices.push(base + i, base + m + i, base + m + j, base + i, base + m + j, base + j);
            }
            continue;
          }
          // A flat plate, divided finely and laid on the curved face.
          if (isRim && k) break;
          const flat = keep(keep(new wasm.CrossSection(isRim ? (loops as [number, number][][]) : [loop], 'NonZero')).extrude(1));
          const laid = keep(
            keep(flat.refineToLength((chart.s.kind === 'ball' || chart.s.kind === 'cylinder' ? chart.s.r : 1) > 2 ? 0.11 : 0.07)).warp((v) => {
              const p = chart.from(v[0], v[1], v[2] > 0.5 ? LIFT + 0.0012 * level : SUNK);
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
    return { ...bare, positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices), paint: new Int16Array(paint), faults };
  });
}

function buildPiece(wasm: ManifoldToplevel, model: Model, piece: Piece, whole: Manifold, bodySurfaces: readonly Surface[], bodyPrims: ReadonlyMap<number, readonly number[]>, fillet: boolean, windows: readonly Manifold[]): BuiltPiece {
  const { spec } = model;
  const { look } = spec;
  const { Manifold: M } = wasm;
  return scoped((keep) => {
    const surfaces = [...bodySurfaces];
    const prims = new Map(bodyPrims);
    let solid = whole;
    const leaf = (s: Surf, side: number): Manifold => {
      const prim = keep(keep(solidOf(wasm, s, keep)).asOriginal());
      prims.set(prim.originalID(), [surfaces.push(surfaceOf(s, -side, false, surfaces.length)) - 1]);
      return prim;
    };
    /** The space on one side of a surface that may be a join. */
    const half = (s: Surf, side: number): Manifold => {
      if (s.kind !== 'join') return side < 0 ? leaf(s, side) : keep(keep(M.cube([9, 9, 9], true)).subtract(leaf(s, side)));
      const parts = s.parts.map(([q, own]) => half(q, side < 0 ? own : -own));
      return parts.reduce((a, b) => keep(s.all === side < 0 ? a.intersect(b) : a.add(b)));
    };
    spec.cuts.forEach((c, i) => {
      const side = piece.sides[i];
      if (!side) return;
      // The mechanism in the open slits reaches a little under the rounded edges beside them.
      const s = grown(c.s, side * (piece.star ? -0.03 : GAP));
      if (s.kind === 'join') {
        solid = keep(solid.intersect(half(s, side)));
        return;
      }
      const prim = leaf(s, side);
      solid = keep(side < 0 ? solid.intersect(prim) : solid.subtract(prim));
    });
    if (fillet && !piece.star) {
      const opts: FilletOptions = { outerRadius: look.round, innerRadius: look.inner ?? 0.008, step: 0.04, arcStep: Math.PI / 6, maxReach: look.skin ? undefined : look.border * 0.62, maxTurn: Math.PI / 12 };
      const ridge: FilletOptions = { ...opts, outerRadius: look.ridge ?? look.round };
      const isLevel = (s: Surface, p: Vec3) => s.kind === 'plane' && Math.abs(s.n(p)[1]) > 0.9999;
      const deep = (p: Vec3) => Math.hypot(p[0], p[2]) < 0.45;
      /** The radius between two cuts, or a cut and a hole. */
      const within = (a: Surface, b: Surface, p: Vec3): number => {
        const [level, hole] = [isLevel(a, p) !== isLevel(b, p), a.group >= HOLES !== b.group >= HOLES];
        return (hole ? !level && look.tip : level && !deep(p) && look.foot) || opts.innerRadius;
      };
      /** Large radii end before the middle: two edges in line would open a tunnel right through the puzzle. */
      const split = (c: Crease): readonly Crease[] => {
        if (!look.foot || c.points.length < 2 || isLevel(surfaces[c.a], c.points[0]) === isLevel(surfaces[c.b], c.points[0])) return [c];
        const fine = c.points.slice(1).reduce<Vec3[]>((out, p) => {
          const from = out[out.length - 1];
          const n = Math.ceil(length(sub(p, from)) / 0.05);
          for (let i = 1; i <= n; i++) out.push(add(from, scale(sub(p, from), i / n)));
          return out;
        }, [c.points[0]]);
        const parts: Vec3[][] = [];
        fine.forEach((p, i) => {
          if (!i || deep(p) !== deep(fine[i - 1])) parts.push(i ? [fine[i - 1]] : []);
          parts[parts.length - 1].push(p);
        });
        return parts.filter((q) => q.length > 1).map((points) => ({ ...c, points }));
      };
      /** Not two walls deep in an opening, nor the speck where a round corner runs into a wall. */
      const isEdge = ({ a, b, points }: Crease) => (surfaces[a].outer || surfaces[b].outer) && points.some((p) => length(sub(p, points[0])) > 0.004);
      /** A remover cut off at the ends of its crease beyond which the piece goes on: there it would cut a groove. */
      const stopped = (m: Manifold, { a, b, points }: Crease): Manifold => [points, [...points].reverse()].reduce((left, line) => {
        const [p] = line;
        // The last bit of a crease may be too short to tell its direction.
        const back = line.find((q) => length(sub(q, p)) > 0.01) ?? line[line.length - 1];
        const along = normalize(cross(surfaces[a].n(p), surfaces[b].n(p)));
        const out = scale(along, dot(along, sub(p, back)) < 0 ? -1 : 1);
        const beyond = sub(add(p, scale(out, 0.03)), scale(add(surfaces[a].n(p), surfaces[b].n(p)), 0.01));
        const isIn = spec.body.every((f) => !!f.inner !== piece.inner || gap(f.s, beyond) < 0) && model.sidesOf(beyond)?.every((x, i) => x === piece.sides[i]);
        // A hair over, so that no film is left between two of them.
        return isIn ? keep(left.trimByPlane(scale(out, -1) as [number, number, number], -dot(out, p) - 0.001)) : left;
      }, m);
      const removers = findCreases(solid.getMesh(), surfaces, prims).filter((c) => !look.stops || isEdge(c)).flatMap(split).flatMap((c) =>
        creaseRemovers(wasm, surfaces[c.a], surfaces[c.b], c.points, {
          ...(surfaces[c.a].outer && surfaces[c.b].outer ? (look.stops && piece.inner ? { ...ridge, outerRadius: look.round } : ridge) : { ...opts, innerRadius: within(surfaces[c.a], surfaces[c.b], c.points[c.points.length >> 1]) }),
          // A straight crease needs no profiles between its ends.
          step: surfaces[c.a].kind === 'plane' && surfaces[c.b].kind === 'plane' ? 0.4 : 0.08,
        }).map(keep).map((m) => (look.stops ? stopped(m, c) : m)),
      );
      if (removers.length) solid = keep(M.difference([solid, ...removers]));
    }
    for (const w of windows) solid = keep(solid.subtract(w));
    // Specks the rounding tool leaves at sharp tips.
    const parts = solid.decompose().map(keep);
    if (parts.length > 1) solid = parts.reduce((a, b) => (b.volume() > a.volume() ? b : a));

    // The shaft in the holes: this half of the middle layer has its half of it, a hair over the slit so that no light gets through.
    const slit = spec.cuts.findIndex((c, i) => c.s.kind === 'plane' && Math.abs(c.s.n[1]) < 1e-9 && piece.sides[i]);
    if (look.pin && slit >= 0 && Math.abs(piece.center[1]) < 1e-3) {
      const { r, y } = look.pin;
      const outside = (s: Surf) => {
        const prim = keep(keep(solidOf(wasm, s, keep)).asOriginal());
        prims.set(prim.originalID(), [surfaces.push(surfaceOf(s, 1, false, surfaces.length)) - 1]);
        return prim;
      };
      const rod = keep(keep(outside(cylinder([0, 0, 0], [0, 1, 0], r)).intersect(outside(plane([0, 1, 0], y)))).intersect(outside(plane([0, -1, 0], y))));
      const side = piece.sides[slit];
      const own = leaf(grown(spec.cuts[slit].s, -side * 0.002), side);
      solid = keep(solid.add(keep(side < 0 ? rod.intersect(own) : rod.subtract(own))));
    }
    const data = bodyData(solid.getMesh(), surfaces, prims);
    const outside =
      look.skin === 'paint' && piece !== model.core && !piece.star
        ? paintOutside(model, piece, data)
        : { positions: [...data.positions], normals: [...data.normals], paint: new Array<number>(data.positions.length / 3).fill(piece.star ? STAR : -1), indices: [...data.indices] };
    // Its own faces; what shows none, and the ball in the middle, takes those of the whole puzzle.
    const own = [...spec.body.keys()].filter((i) => (piece !== model.core && piece.faces.length ? piece.faces.includes(i) : !!spec.body[i].inner === piece.inner && !spec.body[i].bare));
    const colours: OwnFace[] = own.map((i) => ({ color: i, depth: (p) => gap(spec.body[i].s, p) }));
    // The upright flat faces lie at 1 from the axis: this one is nearer than they are within the shaft.
    if (look.shaft && !own.includes(0)) colours.push({ color: 0, depth: (p) => 2 * look.shaft! - 1 - Math.hypot(p[0], p[2]) });
    const isThrough = look.through && !piece.star && (look.through !== 'pieces' || piece !== model.core);
    const { positions, normals, paint, indices } = isThrough ? colourThrough(outside, colours, !!look.shaft || spec.body.some((f) => f.s.kind !== 'plane')) : outside;
    const bare = { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices), paint: new Int16Array(paint), stickersFrom: indices.length, faults: 0 };
    return look.skin || piece === model.core ? bare : stickered(wasm, model, piece, bare);
  });
}

/** Twice the area a loop goes round, positive anticlockwise. */
const around = (l: ReadonlyArray<readonly [number, number]>): number => l.reduce((sum, a, i) => sum + a[0] * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * a[1], 0);
