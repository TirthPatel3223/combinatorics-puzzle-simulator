import { type Mat3, type Vec3, dot, length, mat3Vec, scale, sub } from '../puzzle/vec';
import { OrientationTable } from '../quantum4/orient';
import { forPuzzle, stored } from '../render/modelStore';
import { type CellKind, type Solid, centreOf, faceDistance, findCells, solidDistance } from './cells';
import { DODECA_CORNERS } from './frames';
import type { DodecaId } from './ids';
import { type Region, along, distanceTo } from './region';
import { type CapSpec, DODECA_SPECS, type DodecaSpec, type GripSpec } from './specs';

export interface Piece {
  readonly id: number;
  /** Index into `DodecaModel.kinds`, and the rotation that carries the kind's first piece to this place. */
  readonly kind: number;
  readonly home: Mat3;
  readonly points: readonly Vec3[];
  readonly centre: Vec3;
  /** Largest distance of a point from the centre. */
  readonly radius: number;
  /** Axes whose cut runs along the piece. */
  readonly cuts: readonly number[];
  /** Faces of the solid it shows. */
  readonly faces: readonly number[];
  readonly solid: Solid;
}
/** What a cut takes off. `body` 1 belongs to the puzzle inside a hollow one. */
export interface Cap {
  readonly id: string;
  readonly n: Vec3;
  readonly region: Region;
  readonly body: number;
}
export interface Kind extends CellKind {
  readonly body: number;
  /** Not a piece: the dark bottom of a pit, see `DodecaSpec.pits`. */
  readonly pit?: boolean;
}
/** A turn takes what lies in all caps `within` and in none of `without`. */
export interface Part {
  readonly within: readonly number[];
  readonly without: readonly number[];
}
export interface Grip extends GripSpec {
  readonly index: number;
  /** What it takes along, for each body; null: nothing. */
  readonly parts: ReadonlyArray<Part | null>;
  /** The same while it holds the glued piece. */
  readonly held?: ReadonlyArray<Part | null>;
  /** Angle of one step. */
  readonly step: number;
}
export interface DodecaModel {
  readonly spec: DodecaSpec;
  /** Model units per millimetre. */
  readonly mm: number;
  readonly kinds: readonly Kind[];
  /** Every cut there is, those of the inside puzzle last. */
  readonly caps: readonly Cap[];
  /** Pieces that show on the outside first (`surface` of them), then those that only fill the inside. */
  readonly pieces: readonly Piece[];
  readonly surface: number;
  readonly grips: readonly Grip[];
  readonly gripById: ReadonlyMap<string, Grip>;
  /** The piece that is one with the middle of the puzzle inside, or -1. */
  readonly glued: number;
  readonly table: OrientationTable;
}

/** A piece may reach this far across a cut (0.1 to 0.2 mm on the real puzzles). */
export const STRADDLE_TOL = 0.004;

export function buildModel(spec: DodecaSpec): DodecaModel {
  const caps: Cap[] = (spec.caps ?? spec.grips.map((g): CapSpec => ({ id: g.id, n: g.n, cut: spec.cut }))).map((c) => ({ id: c.id, n: c.n, region: along(c.cut, c.n), body: c.body ?? 0 }));
  const capIndex = (id: string): number => {
    const i = caps.findIndex((c) => c.id === id);
    if (i < 0) throw new Error(`${spec.id}: no cut ${id}`);
    return i;
  };
  const part = (p: { readonly within?: readonly string[]; readonly without?: readonly string[] }): Part => ({ within: (p.within ?? []).map(capIndex), without: (p.without ?? []).map(capIndex) });
  const grips = spec.grips.map((g, index): Grip => ({ ...g, index, step: (2 * Math.PI) / g.order, parts: g.takes ? g.takes.map((p) => p && part(p)) : [part({ within: [g.id] })], held: g.holding?.map((p) => p && part(p)) }));
  const solids = [spec.solid, ...(spec.inner ? [spec.inner] : [])];
  const found = stored('cells', () => solids.flatMap((solid, body) => {
    const own = caps.flatMap((c, i) => (c.body === body ? [i] : []));
    const ignore = spec.ignore && ((inside: readonly number[]) => {
      const off = spec.ignore!(new Set(inside.map((i) => caps[own[i]].id)));
      return new Set(own.flatMap((c, i) => (off(caps[c].id) ? [i] : [])));
    });
    return findCells(solid, own.map((i) => caps[i].region), spec.group, spec.grid ?? 0.03, ignore)
      .map((k): Kind => ({ ...k, inside: k.inside.map((i) => own[i]), cuts: k.cuts.map((i) => own[i]), body }));
  }).filter((k) => !spec.omit?.(new Set(k.inside.map((i) => caps[i].id)), k.body)));
  const pit = (k: Kind) => !!k.faces.length && !!spec.pits?.(new Set(k.inside.map((i) => caps[i].id)));
  const kinds = [...found.filter((k) => k.faces.length), ...found.filter((k) => !k.faces.length)].map((k): Kind => (pit(k) ? { ...k, pit: true } : k));
  const shapes = caps.map((c) => JSON.stringify({ ...c.region, n: c.body }));
  const pieces = kinds.flatMap((k, kind) => k.at.map((home) => {
    const points = k.points.map((p) => mat3Vec(home, p));
    const centre = centreOf(points);
    const solid = solids[k.body];
    const turned = (ids: readonly number[], of: ReadonlyArray<{ readonly n: Vec3 }>, same = (_i: number, _j: number) => true) => ids.map((i) => of.findIndex((g, j) => same(i, j) && dot(g.n, mat3Vec(home, of[i].n)) > 1 - 1e-7));
    return { kind, home, points, centre, solid, radius: Math.max(...points.map((p) => length(sub(p, centre)))), cuts: turned(k.cuts, caps, (i, j) => shapes[i] === shapes[j]), faces: solid.ball ? [0] : turned(k.faces, solid.faces) };
  })).map((p, id): Piece => ({ id, ...p }));
  const corner = DODECA_CORNERS.find((c) => c.id === spec.glued);
  const glued = corner ? pieces.findIndex((p) => kinds[p.kind].body === 0 && dot(p.centre, corner.n) > length(p.centre) * (1 - 1e-4)) : -1;
  if (spec.glued && glued < 0) throw new Error(`${spec.id}: no corner ${spec.glued}`);
  return {
    glued, spec, mm: spec.unit / spec.sizeMm, kinds, caps, pieces, surface: pieces.filter((p) => p.faces.length).length,
    grips, gripById: new Map(grips.map((g) => [g.id, g])), table: new OrientationTable(),
  };
}

const models = new Map<DodecaId, DodecaModel>();
export function dodecaModel(id: DodecaId): DodecaModel {
  let m = models.get(id);
  if (!m) models.set(id, (m = forPuzzle(id, () => buildModel(DODECA_SPECS[id]))));
  return m;
}

export const INSIDE = 1;
export const OUTSIDE = 2;
export const ACROSS = 3;
/** Where a piece turned by `m` lies: in what the axis turns, out of it, or across the cut. */
export function sideOf(piece: Piece, m: Mat3, region: Region): number {
  const mid = distanceTo(region, mat3Vec(m, piece.centre));
  if (mid < -piece.radius) return INSIDE;
  if (mid > piece.radius) return OUTSIDE;
  // Turn the region the other way rather than every point.
  const [x, y, z] = region.n;
  const own = { ...region, n: [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z] as Vec3 };
  let lo = false;
  let hi = false;
  for (const p of piece.points) {
    const d = distanceTo(own, p);
    if (d > STRADDLE_TOL) hi = true;
    else if (d < -STRADDLE_TOL) lo = true;
    if (lo && hi) return ACROSS;
  }
  return lo ? INSIDE : hi ? OUTSIDE : mid < 0 ? INSIDE : OUTSIDE;
}

/** How far the points of a turned piece stand out of the solved shape. */
export function standsOut(model: DodecaModel, piece: Piece, m: Mat3): number {
  let d = -Infinity;
  for (const p of piece.points) d = Math.max(d, solidDistance({ ...model.spec.solid, hollow: undefined }, mat3Vec(m, p)));
  return d;
}
/** The colour zone of a spot on the outside: the face it lies on, or on a ball the nearest face. */
export function zoneAt(spec: DodecaSpec, p: Vec3): number {
  const whole = spec.zones.findIndex((z) => z.cap && distanceTo(z.cap, p) < 0);
  if (whole >= 0) return whole;
  let best = 0;
  let top = -Infinity;
  spec.zones.forEach((z, i) => {
    if (z.cap) return;
    const s = z.r ? faceDistance(z, p) : spec.solid.faces.some((f) => f.r) ? dot(z.n, p) - z.d : dot(z.n, p) / z.d;
    if (s > top) [top, best] = [s, i];
  });
  return best;
}
export const onSurface = (spec: DodecaSpec, p: Vec3): Vec3 => {
  if (spec.solid.ball) return scale(p, spec.solid.ball / length(p));
  let [lo, hi] = [0, 3 / length(p)];
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (Math.max(...spec.solid.faces.map((f) => faceDistance(f, scale(p, mid)))) > 0) hi = mid;
    else lo = mid;
  }
  return scale(p, lo);
};
