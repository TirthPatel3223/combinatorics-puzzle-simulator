/** The pieces of a puzzle: the parts its cuts divide the body into, found by sampling, with the points that decide what can turn. */

import { forPuzzle, stored } from '../render/modelStore';
import { OrientationTable, aligningTurn, rotationByAngle } from '../curvy/orient';
import { type Mat3, type Vec3, add, dot, length, mat3Mul, mat3Transpose, mat3Vec, normalize, scale, solve3, sub } from '../puzzle/vec';
import type { Grip, InkCell, Side, Spec } from './spec';
import { inHole, outsideBy, partsOf } from './body';
import { Bars } from './bars';
import { Carrier } from './carry';
import { type Surf, type Track, gap, leavesOf, reach, tracksOf } from './surface';

const TAU = 2 * Math.PI;

/** An anticlockwise turn, with its cosine and sine kept exact. */
export interface Align {
  readonly angle: number;
  readonly c: number;
  readonly s: number;
}

export interface Spot {
  readonly p: Vec3;
  readonly face: number;
  readonly color: number;
}

export interface Piece {
  /** For every cut the side the piece is on, 0 where the cut does not exist. */
  readonly sides: readonly (Side | 0)[];
  /** Its corners where all is flat, else points at its extremes, a little inside. */
  readonly hull: readonly Vec3[];
  /** Points on the outside of the puzzle. */
  readonly spots: readonly Spot[];
  readonly center: Vec3;
  /** Its middle on the regular puzzle under a mirror puzzle, if there is one (Spec.under). */
  readonly seat?: Vec3;
  /** Body faces it shows. */
  readonly faces: readonly number[];
  /** Part of the mechanism that shows through the slits. */
  readonly star: boolean;
  /** The cuts that bound it, as what another cut must share to line up with them. */
  readonly walls: readonly Track[];
  /** Inside the fixed shell. */
  readonly inner: boolean;
  /** No face shows it. */
  readonly hidden: boolean;
  /** With Spec.exact: its corners are worked out, not sampled. */
  readonly isFlat?: boolean;
}

/** Points closer to a cut than this belong to no piece. */
export const MARGIN = 2e-3;
const SAME = 1e-6;

/** `count` directions spread evenly. */
export function directions(count: number): Vec3[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i): Vec3 => {
    const y = 1 - (2 * i + 1) / count;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(golden * i) * r, y, Math.sin(golden * i) * r];
  });
}

/** How far out along a ray from the centre a convex part beside it reaches, or 0. */
function lastInside(walls: readonly Surf[], d: Vec3): number {
  const isIn = (t: number) => walls.every((s) => gap(s, scale(d, t)) < 0);
  const step = 0.02;
  let t = 3;
  while (t > 0 && !isIn(t)) t -= step;
  if (t <= 0) return 0;
  let [least, most] = [t, t + step];
  for (let i = 0; i < 40; i++) {
    const mid = (least + most) / 2;
    if (isIn(mid)) least = mid;
    else most = mid;
  }
  return least;
}

type Plane = Extract<Surf, { kind: 'plane' }>;
/** The corners of a flat-sided solid given by half-spaces (surface, side). */
function cornersOf(walls: ReadonlyArray<readonly [Plane, Side]>): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i < walls.length; i++) {
    for (let j = i + 1; j < walls.length; j++) {
      for (let k = j + 1; k < walls.length; k++) {
        const [a, b, c] = [walls[i][0], walls[j][0], walls[k][0]];
        if (Math.abs(dot(a.n, [b.n[1] * c.n[2] - b.n[2] * c.n[1], b.n[2] * c.n[0] - b.n[0] * c.n[2], b.n[0] * c.n[1] - b.n[1] * c.n[0]])) < 1e-6) continue;
        const p = solve3(a.n, b.n, c.n, [a.d, b.d, c.d]);
        if (!p || walls.some(([s, side]) => gap(s, p) * side < -SAME)) continue;
        if (!out.some((q) => length(sub(p, q)) < 1e-5)) out.push(p);
      }
    }
  }
  return out;
}

export class Model {
  readonly table = new OrientationTable();
  readonly pieces: readonly Piece[];
  /** The part in the middle, if there is one. */
  readonly core: Piece | null = null;
  /** The body lies within this of the centre. */
  readonly radius: number;
  /** The distinct axes, for the names on the stage. */
  readonly ends: ReadonlyArray<{ readonly axis: Vec3; readonly grips: readonly number[] }>;
  /** Per grip: those whose layers share pieces with its own in the solved puzzle. */
  /** Per grip: its axis and all other grips. */
  readonly gripInfo: readonly { readonly axis: Vec3; readonly others: readonly number[] }[];
  /** The grips, then the layers that hidden gears move along with some of them. */
  readonly layers: readonly Pick<Grip, 'axis' | 'region' | 'hold' | 'middle'>[];
  /** Per grip: the layer that goes along with it, if any. */
  readonly along: readonly (number | null)[];
  /** Every cut that ends a layer. */
  private readonly tracks: readonly Track[];
  /** The pieces of Spec.bonds. */
  readonly tagged: readonly number[];
  /** Which bar runs into which, where there are bars. */
  readonly bars: Bars | null;
  /** What decides the pieces of a half, where the cuts alone do not. */
  readonly carrier: Carrier | null;
  private readonly sideMemo: Map<number, Int8Array>[];
  private readonly besideMemo: Map<number, boolean>[];
  private readonly alignMemo: Map<number, readonly Align[]>[];

  constructor(readonly spec: Spec, isWhole = true) {
    const dragged = spec.grips.flatMap(({ drags }) => drags ?? []);
    this.layers = [...spec.grips, ...dragged];
    this.along = spec.grips.map(({ drags }) => (drags ? spec.grips.length + dragged.indexOf(drags) : null));
    ({ radius: this.radius, core: this.core, pieces: this.pieces } = isWhole ? stored('pieces', () => this.findPieces()) : this.findPieces());
    this.tracks = distinct(spec.grips.flatMap((g) => g.region.flatMap(([s]) => tracksOf(s))));
    this.tagged = (spec.bonds?.at ?? []).map((v) => this.pieces.reduce((best, p, i) => (dot(outward(p.center), outward(v)) > dot(outward(this.pieces[best].center), outward(v)) ? i : best), 0));
    this.bars = spec.bars ? new Bars(this, spec.bars.foot) : null;
    this.carrier = spec.carry ? new Carrier(this, spec.carry) : null;
    this.sideMemo = this.pieces.map(() => new Map());
    this.besideMemo = this.pieces.map(() => new Map());

    const ends: { axis: Vec3; grips: number[] }[] = [];
    spec.grips.forEach((g, i) => {
      const at = ends.find((e) => dot(e.axis, g.axis) > 0.9999);
      if (at) at.grips.push(i);
      else ends.push({ axis: g.axis, grips: [i] });
    });
    this.ends = ends;
    this.alignMemo = this.pieces.map(() => new Map());
    // Every other layer counts: corners that share no piece when solved can line up once the puzzle has jumbled.
    this.gripInfo = spec.grips.map(({ axis }, g) => ({ axis, others: [...spec.grips.keys()].filter((h) => h !== g) }));
  }

  /** Samples the body: what of it lies on which side of every cut. */
  private findPieces(): Pick<Model, 'radius' | 'core' | 'pieces'> {
    const { spec } = this;
    const flat = !spec.shell && !spec.holes && !spec.hub && !spec.slots && [...spec.body, ...spec.cuts].every((f) => f.s.kind === 'plane');
    /** The parts that do not hold the centre. */
    const beside = new Set([false, true].flatMap((side) => partsOf(spec.body, side)).filter((part) => part.some((i) => gap(spec.body[i].s, [0, 0, 0]) > 0)));
    const hit = (d: Vec3, inner: boolean) => {
      let t = 0;
      let face = 0;
      for (const part of partsOf(spec.body, inner)) {
        let end = Infinity;
        let on = 0;
        if (beside.has(part)) {
          const far = lastInside(part.map((i) => spec.body[i].s), d);
          if (far > t) [t, face] = [far, part.reduce((a, b) => (gap(spec.body[b].s, scale(d, far)) > gap(spec.body[a].s, scale(d, far)) ? b : a))];
          continue;
        }
        for (const i of part) {
          const r = reach(spec.body[i].s, [0, 0, 0], d);
          if (r < end) [end, on] = [r, i];
        }
        if (end > t) [t, face] = [end, on];
      }
      return { p: scale(d, t), face, t };
    };
    const rays = directions(spec.cuts.length > 7 ? 24000 : 9000).map((d) => {
      const out = hit(d, false);
      return spec.shell && gap(spec.shell, out.p) < 0 ? hit(d, true) : out;
    });
    const radius = rays.reduce((m, r) => Math.max(m, r.t), 0);

    const found = new Map<string, { sides: (Side | 0)[]; points: Vec3[]; spots: Spot[] }>();
    const put = (p: Vec3, spot?: Spot) => {
      if (spec.specks?.(p)) return;
      const sides = this.sidesOf(p);
      if (!sides) return;
      const key = sides.join();
      let it = found.get(key);
      if (!it) found.set(key, (it = { sides, points: [], spots: [] }));
      it.points.push(p);
      if (spot) it.spots.push(spot);
    };
    for (const { p: end, face: hitFace } of rays) {
      const face = spec.body[hitFace].same ?? hitFace;
      let p = end;
      // What lies recessed in an opening is seen too.
      if (spec.dye) for (let k = 0.98; k > 0.6 && inHole(spec, p, MARGIN); k -= 0.02) p = scale(end, k);
      if (spec.sunken) for (let k = 0.99; k > spec.sunken && inHole(spec, p, MARGIN); k -= 0.01) p = scale(end, k);
      // A corner of the body is no clean sample of either of its faces, nor is a line between two stickers.
      if (inHole(spec, p, MARGIN)) continue;
      const clean = !spec.body[face].bare && spec.body.every((f, i) => i === hitFace || !!f.inner !== !!spec.body[face].inner || (f.part ?? 0) !== (spec.body[hitFace].part ?? 0) || gap(f.s, end) < -MARGIN) && !spec.ink?.some((c) => c.face === face && c.sides.some(([s]) => Math.abs(gap(s, p)) < 0.01));
      if (clean) put(p, { p, face, color: this.colorAt(p, face) });
      else put(p);
    }
    const N = 38;
    const step = (2 * radius) / N;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        for (let k = 0; k < N; k++) {
          const p: Vec3 = [(i + 0.5) * step - radius, (j + 0.47) * step - radius, (k + 0.53) * step - radius];
          if (outsideBy(spec, p, !!spec.shell && gap(spec.shell, p) < 0).d < -MARGIN && !inHole(spec, p, MARGIN)) put(p);
        }
      }
    }
    const dirs = directions(120);
    // The real pieces end before a sliver this small.
    const seen = rays.length;
    const cells = [...found.values()].filter(({ spots }) => !spec.crumb || !spots.length || spots.length > spec.crumb * seen).filter(({ spots }) => !spec.empty || !spots.length || spots.filter((s) => spec.empty!(s.p)).length < spots.length / 2);
    const all = cells.map(({ sides, points, spots }): Piece => {
      // A join of flat and round parts bounds a piece like its flat ones, if the piece is all on one side of each of those.
      const leaves = spec.exact ? spec.cuts.flatMap((c, i) => (sides[i] && c.s.kind === 'join' ? leavesOf(c.s).filter((s) => s.kind === 'plane') : [])) : [];
      const isBeyond = leaves.map((s) => points.map((p) => gap(s, p) > 0)).map((on) => (on.every((x) => x) ? 1 : on.some((x) => x) ? 0 : -1));
      const isFlat = flat || (!!spec.exact && isBeyond.every((x) => x));
      const bounds = [
        ...spec.cuts.flatMap((c, i): [Plane, Side][] => (sides[i] && c.s.kind === 'plane' ? [[c.s, sides[i] as Side]] : [])),
        ...(isFlat ? leaves.map((s, i): [Plane, Side] => [s, isBeyond[i] as Side]) : []),
      ];
      const hull = isFlat
        ? partsOf(spec.body).flatMap((part) => cornersOf([...bounds, ...part.map((i): [Plane, Side] => [spec.body[i].s as Plane, -1])]))
        : [...new Set([...dirs.map((d) => points.reduce((a, b) => (dot(b, d) > dot(a, d) ? b : a))), ...thin(points, 160)])];
      const c = (isFlat ? hull : points).reduce((a, b) => add(a, b), [0, 0, 0] as Vec3);
      const count = new Map<number, number>();
      for (const s of spots) count.set(s.face, (count.get(s.face) ?? 0) + 1);
      const stickers = new Set(spots.map((s) => spec.ink?.findIndex((c) => c.face === s.face && c.sides.every(([q, side]) => gap(q, s.p) * side > 0)))).size;
      return {
        sides,
        hull,
        // Every sticker of a piece that has many of them needs some.
        spots: withAll(spec, spots, thin(spots, stickers > 6 ? 30 * stickers : 60)),
        center: scale(c, 1 / (isFlat ? hull : points).length),
        faces: [...count.keys()].sort((a, b) => a - b),
        star: !!spec.star?.cuts.every((i) => sides[i] === 1),
        walls: isFlat
          ? bounds.flatMap(([s]) => (hull.filter((p) => Math.abs(gap(s, p)) < 1e-5).length > 2 ? tracksOf(s) : []))
          : spec.jumbles ? distinct(spec.cuts.flatMap((c, i) => (sides[i] ? leavesOf(c.s).flatMap((s) => (points.some((p) => Math.abs(gap(s, p)) < 0.05) ? tracksOf(s) : [])) : []))) : [],
        inner: !!spec.shell && gap(spec.shell, points[0]) < 0,
        hidden: !spots.length,
        ...(spec.exact && isFlat ? { isFlat } : {}),
      };
    });
    // A part no face shows belongs to the mechanism: the one around its centre is drawn, pockets behind the pieces stay empty.
    const inside = all.filter((p) => !p.spots.length);
    let core: Piece | null = inside.length ? inside.reduce((a, b) => (length(b.center) < length(a.center) ? b : a)) : null;
    const mid = this.sidesOf([0, 0, 0])?.join();
    if (core?.sides.join() !== mid) core = null;
    const shown = all.filter((p) => p.spots.length || (p !== core && (typeof spec.hidden === 'function' ? spec.hidden(p.center) : spec.hidden)));
    // Measured on points, so like pieces differ a little: each gets the mean over the solid's rotations.
    const centers = shown.map((p) => p.center);
    const nearest = (all: readonly Vec3[], there: Vec3) => all.reduce((a, b) => (length(sub(b, there)) < length(sub(a, there)) ? b : a));
    const mean = (same: readonly Vec3[]) => scale(same.reduce((a, b) => add(a, b)), 1 / same.length);
    const even = (all: readonly Vec3[]) => all.map((c) => mean(spec.group.map((g) => mat3Vec(mat3Transpose(g), nearest(all, mat3Vec(g, c))))));
    let evened = even(centers);
    // Where turns swap pieces that no rotation of the solid does, their places have to match as well.
    if (spec.swaps) {
      const layers = spec.grips.map(({ axis, region, degrees }) => ({ turn: rotationByAngle(axis, (degrees * Math.PI) / 180), has: (c: Vec3) => region.every(([s, side]) => gap(s, c) * side > 0) }));
      for (let k = 0; k < 60; k++) {
        for (const { turn, has } of layers) evened = evened.map((c) => (has(c) ? mean([c, mat3Vec(mat3Transpose(turn), nearest(evened, mat3Vec(turn, c)))]) : c));
        evened = even(evened);
      }
    }
    let pieces: readonly Piece[] = shown
      .map((p, i) => ({ ...p, center: evened[i], hull: spec.slots ? [outward(evened[i])] : spec.hub ? p.hull.filter(spec.hub) : p.hull }))
      .sort((a, b) => key(a.center) - key(b.center));
    if (spec.jumbles) pieces = alike(pieces, spec.group, dirs);
    if (spec.under) {
      const plain = new Model({ ...spec, ...spec.under, under: undefined }, false);
      const twin = new Map(plain.pieces.map((p) => [p.sides.join(), p]));
      pieces = pieces.map((p) => {
        const even = twin.get(p.sides.join());
        if (!even) throw new Error(`${spec.id}: a piece at ${p.center.map((x) => x.toFixed(2)).join()} is not on the puzzle under it`);
        return { ...p, hull: even.hull, seat: even.center };
      });
    }
    return { radius, core, pieces };
  }

  private readonly products = new Map<number, number>();
  /** Id of the orientation `b`, turned by `a`: as the table's own, but quicker to find again. */
  mul(a: number, b: number): number {
    const k = a * 0x100000 + b;
    let out = this.products.get(k);
    if (out === undefined) this.products.set(k, (out = this.table.mul(a, b)));
    return out;
  }

  /** The turns of a layer that bring a cut side of a piece, turned so, onto another layer's cut. */
  alignsAt(piece: number, orientation: number, grip: number): readonly Align[] {
    const memo = this.alignMemo[piece];
    const id = orientation * this.spec.grips.length + grip;
    let out = memo.get(id);
    if (out) return out;
    const m = this.table.get(orientation);
    const { axis } = this.gripInfo[grip];
    const all: Align[] = [];
    for (const { a, shape } of this.pieces[piece].walls) {
      const w = mat3Vec(m, a);
      const along = dot(w, axis);
      if (Math.abs(along) > 0.9999) continue;
      for (const cut of this.tracks) {
        if (cut.shape !== shape || Math.abs(dot(cut.a, axis) - along) > 1e-5) continue;
        const by = aligningTurn(axis, w, cut.a);
        if (!by) continue;
        const angle = ((by.angle % TAU) + TAU) % TAU;
        if (angle > 1e-4 && angle < TAU - 1e-4) all.push({ angle, c: by.c, s: by.s });
      }
    }
    out = all;
    memo.set(id, out);
    return out;
  }

  /** Per layer: 1 if the piece, turned so, is in it, -1 outside it, 0 across its edge. */
  sidesAt(piece: number, orientation: number): Int8Array {
    const memo = this.sideMemo[piece];
    let out = memo.get(orientation);
    if (!out) memo.set(orientation, (out = this.layersOf(piece, this.table.get(orientation))));
    return out;
  }

  /** Whether the piece stays off the edge of layer `other` while layer `grip` turns a little either way, so that this is no place to stop for it. */
  besideAt(piece: number, orientation: number, grip: number, other: number): boolean {
    const memo = this.besideMemo[piece];
    const n = this.spec.grips.length;
    const id = (orientation * n + grip) * n + other;
    let out = memo.get(id);
    if (out === undefined) {
      const m = this.table.get(orientation);
      const { axis } = this.spec.grips[grip];
      memo.set(id, (out = [BESIDE, -BESIDE].every((x) => this.layerOf(other, this.cornersAt(piece, mat3Mul(rotationByAngle(axis, x), m))) !== 0)));
    }
    return out;
  }

  /** The middle of a piece and its corners, turned by m. */
  private cornersAt(piece: number, m: Mat3): readonly Vec3[] {
    const { hull, center, hidden } = this.pieces[piece];
    const mid = mat3Vec(m, center);
    // Parts inside that give way go where their middle goes.
    return hidden && this.spec.yields ? [mid, mid] : [mid, ...hull.map((p) => mat3Vec(m, p))];
  }

  private layersOf(piece: number, m: Mat3): Int8Array {
    const at = this.cornersAt(piece, m);
    return Int8Array.from(this.layers, (_, h) => this.layerOf(h, at));
  }

  /** `at` = the middle of a piece, then its corners. */
  private layerOf(grip: number, at: readonly Vec3[]): number {
    const { region: whole, hold: region = whole, middle } = this.layers[grip];
    if (middle) return region.every(([s, side]) => gap(s, at[0]) * side > 1e-6) ? 1 : -1;
    let isIn = false;
    let isOut = false;
    if (region.length > 1 && region.every(([s]) => s.kind === 'plane')) {
      // A flat piece may reach right through a slab with every corner outside it: outside is what one plane parts from it.
      isIn = true;
      for (const [s, side] of region) {
        let [least, most] = [Infinity, -Infinity];
        for (let i = 1; i < at.length; i++) {
          const x = gap(s, at[i]) * side;
          if (x < least) least = x;
          if (x > most) most = x;
        }
        if (least <= -EDGE) isIn = false;
        if (most < EDGE) isOut = true;
      }
      if (!isIn && !isOut) return 0;
      if (isIn && isOut) isIn = isOut = false;
    } else {
      for (let i = 1; i < at.length; i++) {
        let least = Infinity;
        for (let k = 0; k < region.length; k++) {
          const x = gap(region[k][0], at[i]) * region[k][1];
          if (x < least) least = x;
        }
        if (least > EDGE) isIn = true;
        else if (least < -EDGE) isOut = true;
        if (isIn && isOut) return 0;
      }
    }
    if (isIn || isOut) return isIn ? 1 : -1;
    // Every corner lies on the edge of a slab: the middle tells.
    return region.every(([s, side]) => gap(s, at[0]) * side > 0) ? 1 : -1;
  }

  colorAt(p: Vec3, face: number): number {
    const { ink, body, dye } = this.spec;
    if (dye) return dye(p);
    return ink?.find((c) => c.face === face && c.sides.every(([s, side]) => gap(s, p) * side > 0))?.color ?? body[face].color;
  }

  /** The side of every cut a point is on, or null if it is on a cut. */
  sidesOf(p: Vec3): (Side | 0)[] | null {
    const g = this.spec.cuts.map((c) => gap(c.s, p));
    const sides: (Side | 0)[] = [];
    for (let i = 0; i < g.length; i++) {
      const { within, where } = this.spec.cuts[i];
      if ((within && !within.every(([j, side]) => g[j] * side > 0)) || (where && !where(p))) sides.push(0);
      else if (Math.abs(g[i]) < MARGIN) return null;
      else sides.push(g[i] > 0 ? 1 : -1);
    }
    return sides;
  }

  gripNamed(name: string): number {
    return this.spec.grips.findIndex((g) => g.name === name);
  }

  /** Pieces a hand can hold. */
  get count(): number {
    return this.pieces.filter((p) => !p.star && !p.hidden).length;
  }
}

/** The model of a puzzle as it is, with what is stored for it (render/modelStore.ts). */
export const modelOf = (spec: Spec): Model => forPuzzle(spec.id, () => new Model(spec));

/** A layer's edge is this thick when pieces are tested against it. */
const EDGE = 1e-3;
/** How far beside a stop, in radians, is looked at: wide enough to notice for points sampled this coarsely on curved cuts. */
const BESIDE = 7e-2;

const distinct = (list: readonly Track[]): Track[] => list.filter((t, i) => !list.slice(0, i).some((q) => q.shape === t.shape && dot(q.a, t.a) > 1 - 1e-9));

/** Front to back, right to left, top to bottom: a fixed order that does not depend on the sampling. */
const key = (c: Vec3): number => Math.round(c[1] * 50) * 1e6 + Math.round(c[2] * 50) * 1e3 + Math.round(c[0] * 50);

const thin = <T>(list: readonly T[], most: number): T[] => (list.length <= most ? [...list] : Array.from({ length: most }, (_, i) => list[Math.floor((i * list.length) / most)]));

/** The chosen spots, and some for every small part of a sticker (with `tips` for every side) that has none among them. */
function withAll({ ink, tips }: Spec, all: readonly Spot[], few: Spot[]): Spot[] {
  if (few.length === all.length) return few;
  const lost = !tips ? [] : [...new Set(all.map((s) => s.face))].filter((face) => !few.some((s) => s.face === face));
  const some = [...few, ...lost.flatMap((face) => thin(all.filter((s) => s.face === face), 4))];
  if (!ink) return some;
  const isIn = ({ p }: Spot, c: InkCell) => c.sides.every(([q, side]) => gap(q, p) * side > 0);
  const faces = new Set(all.map((s) => s.face));
  return [...some, ...ink.filter((c) => faces.has(c.face)).flatMap((c) => (some.some((s) => s.face === c.face && isIn(s, c)) ? [] : thin(all.filter((s) => s.face === c.face && isIn(s, c)), 4)))];
}

/** Gives pieces that are turned copies of each other the same points and walls, the farthest found on any of them: their stops must agree. */
function alike(pieces: readonly Piece[], group: readonly Mat3[], dirs: readonly Vec3[]): Piece[] {
  const out = [...pieces];
  const done = new Set<number>();
  pieces.forEach((first, i) => {
    if (done.has(i) || first.isFlat) return;
    const copies = group.flatMap((g) => {
      const there = mat3Vec(g, first.center);
      const to = pieces.findIndex((p) => length(sub(p.center, there)) < 1e-6);
      return to < 0 ? [] : [{ g, to }];
    });
    const points = copies.flatMap(({ g, to }) => pieces[to].hull.map((p) => mat3Vec(mat3Transpose(g), p)));
    const hull = [...new Set([...dirs.map((d) => points.reduce((a, b) => (dot(b, d) > dot(a, d) ? b : a))), ...thin(points, 160)])];
    const walls = distinct(copies.flatMap(({ g, to }) => pieces[to].walls.map((w) => ({ ...w, a: mat3Vec(mat3Transpose(g), w.a) }))));
    for (const to of new Set(copies.map((c) => c.to))) {
      done.add(to);
      const own = copies.filter((c) => c.to === to);
      out[to] = {
        ...pieces[to],
        hull: own.flatMap(({ g }) => hull.map((p) => mat3Vec(g, p))),
        walls: distinct(own.flatMap(({ g }) => walls.map((w) => ({ ...w, a: mat3Vec(g, w.a) })))),
      };
    }
  });
  return out;
}

export const outward = (v: Vec3): Vec3 => (length(v) > 1e-9 ? normalize(v) : [0, 1, 0]);
