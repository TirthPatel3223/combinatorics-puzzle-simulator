import { type Mat3, type Vec3, dot, length, mat3Vec, scale, sub } from '../puzzle/vec';
import { OrientationTable } from '../quantum4/orient';
import { type CellKind, centreOf, findCells, solidDistance } from './cells';
import type { DodecaId } from './ids';
import { type Region, along, distanceTo } from './region';
import { DODECA_SPECS, type DodecaSpec, type GripSpec } from './specs';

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
}
export interface Grip extends GripSpec {
  readonly index: number;
  readonly region: Region;
  /** Angle of one step. */
  readonly step: number;
}
export interface DodecaModel {
  readonly spec: DodecaSpec;
  /** Model units per millimetre. */
  readonly mm: number;
  readonly kinds: readonly CellKind[];
  /** Pieces that show on the outside first (`surface` of them), then those that only fill the inside. */
  readonly pieces: readonly Piece[];
  readonly surface: number;
  readonly grips: readonly Grip[];
  readonly gripById: ReadonlyMap<string, Grip>;
  readonly table: OrientationTable;
}

/** A piece may reach this far across a cut (0.1 to 0.2 mm on the real puzzles). */
export const STRADDLE_TOL = 0.004;

export function buildModel(spec: DodecaSpec): DodecaModel {
  const grips = spec.grips.map((g, index): Grip => ({ ...g, index, region: along(spec.cut, g.n), step: (2 * Math.PI) / g.order }));
  const found = findCells(spec.solid, grips.map((g) => g.region), spec.group, spec.grid ?? 0.03);
  const kinds = [...found.filter((k) => k.faces.length), ...found.filter((k) => !k.faces.length)];
  const pieces = kinds.flatMap((k, kind) => k.at.map((home) => {
    const points = k.points.map((p) => mat3Vec(home, p));
    const centre = centreOf(points);
    const turned = (ids: readonly number[], of: ReadonlyArray<{ readonly n: Vec3 }>) => ids.map((i) => of.findIndex((g) => dot(g.n, mat3Vec(home, of[i].n)) > 1 - 1e-7));
    return { kind, home, points, centre, radius: Math.max(...points.map((p) => length(sub(p, centre)))), cuts: turned(k.cuts, grips), faces: spec.solid.ball ? [0] : turned(k.faces, spec.solid.faces) };
  })).map((p, id): Piece => ({ id, ...p }));
  return {
    spec, mm: spec.unit / spec.sizeMm, kinds, pieces, surface: pieces.filter((p) => p.faces.length).length,
    grips, gripById: new Map(grips.map((g) => [g.id, g])), table: new OrientationTable(),
  };
}

const models = new Map<DodecaId, DodecaModel>();
export function dodecaModel(id: DodecaId): DodecaModel {
  let m = models.get(id);
  if (!m) models.set(id, (m = buildModel(DODECA_SPECS[id])));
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
  for (const p of piece.points) d = Math.max(d, solidDistance(model.spec.solid, mat3Vec(m, p)));
  return d;
}
/** The colour zone of a spot on the outside: the face it lies on, or on a ball the nearest face. */
export function zoneAt(spec: DodecaSpec, p: Vec3): number {
  let best = 0;
  let top = -Infinity;
  spec.zones.forEach((z, i) => {
    const s = dot(z.n, p) / z.d;
    if (s > top) [top, best] = [s, i];
  });
  return best;
}
export const onSurface = (spec: DodecaSpec, p: Vec3): Vec3 => {
  if (spec.solid.ball) return scale(p, spec.solid.ball / length(p));
  return scale(p, 1 / Math.max(...spec.solid.faces.map((f) => dot(f.n, p) / f.d)));
};
