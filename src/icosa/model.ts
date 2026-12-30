/**
 * The pieces of a puzzle, found from its cuts, and how a piece lies to every cut in any position.
 *
 * The surface is covered with a fine grid. Points on the same side of every cut and connected to each other are one
 * piece. Pieces that one of the 60 rotations takes into each other share a shape. Each shape gets sample points on
 * its borders (exactly: where the grid's lines cross a cut, and where two cuts cross), at several depths down to the
 * core, which decide whether a turned piece crosses a cut.
 */

import { OrientationTable, rotationByAngle } from '../curvy/orient';
import { type Mat3, type Vec3, add, cross, dot, length, mat3Mul, mat3Transpose, mat3Vec, normalize, scale, sub } from '../puzzle/vec';
import { GROUP, V } from './frame';
import { type Surface, cutDistance, cutNormal, depth, fieldAt } from './solid';
import { forPuzzle, short, stored } from '../render/modelStore';
import type { PuzzleSpec } from './spec';

/** One cut surface. Real cuts come first; the rest are splits, which only exist inside the cut `within`. */
export interface Wall {
  readonly a: Vec3;
  readonly surface: Surface;
  readonly family: number;
  readonly layer: number;
  /** Axis number, or -1 for a split. */
  readonly axis: number;
  /** For a split, the real cut it is inside of. */
  readonly within: number;
  /** For a split shared by two turning parts, the other one; -1 otherwise. */
  readonly also: number;
}

export interface Axis {
  readonly name: string;
  readonly a: Vec3;
  readonly family: number;
  /** Numbers of its cuts, outermost first. */
  readonly cuts: readonly number[];
}

export interface Shape {
  readonly name: string;
  readonly inside: readonly number[];
  /** Cuts it is outside of that come near it. */
  readonly outside: readonly number[];
  /** The cuts that bound it. */
  readonly bounds: readonly number[];
  /** Faces of the solid it shows. */
  readonly faces: readonly number[];
  /** A point on the surface in its middle. */
  readonly center: Vec3;
  /** Per shown face, a point in the middle of its sticker. */
  readonly middles: readonly Vec3[];
  readonly count: number;
  /** The corner whose cap this piece carries (see Overhang): its axis. */
  readonly cap: Vec3 | null;
  /** Lies under another piece's cap: no stickers. */
  readonly buried: boolean;
  /** The corner whose plain ball this piece is (see Knob). */
  readonly knob: Vec3 | null;
  /** An opening (see Open): nothing is there. */
  readonly absent: boolean;
  /** The axis whose middle piece this is, or -1. */
  readonly middleOf: number;
  /** Without stickers, as a ball or under a cap. */
  readonly bare: boolean;
  /** Packed sample points. */
  readonly pts: Float64Array;
  readonly mid: Vec3;
  readonly radius: number;
}

export interface Piece {
  readonly shape: number;
  /** From the shape to this piece, solved. */
  readonly orientation: Mat3;
  readonly center: Vec3;
  /** Colour of each sticker, in the order of the shape's faces. */
  readonly colors: readonly number[];
}

/** How a piece lies to the cuts, as bits: inside, and across. */
export interface Relation {
  readonly inside: Int32Array;
  readonly across: Int32Array;
  readonly protrudes: boolean;
}

const ON = 1e-9;
/** A piece may reach this far across a cut without blocking it: far less than the gap between pieces. */
export const SLACK = 0.006;
const LEVELS = 5;

interface Cell {
  readonly inside: readonly number[];
  readonly key: string;
  readonly faces: readonly number[];
  readonly center: Vec3;
  readonly middles: readonly Vec3[];
  /** Farthest of its surface points from its middle. */
  readonly reach: number;
}

export class Model {
  readonly walls: readonly Wall[];
  /** Number of real cuts: walls[0..cutCount). */
  readonly cutCount: number;
  readonly words: number;
  readonly axes: readonly Axis[];
  readonly shapes: readonly Shape[];
  readonly pieces: readonly Piece[];
  readonly table = new OrientationTable();
  readonly solvedIds: Int32Array;
  /** Per axis and layer, the cuts of other axes that turning it can block. */
  readonly neighbours: readonly (readonly Int32Array[])[];
  /** Where faces carry flowers: how many sides each axis' face has, and the axes of the faces across them. */
  readonly flowers: { readonly sides: readonly number[]; readonly near: readonly (readonly number[])[] } | null;
  /** The rotations that take the solved puzzle's cuts into themselves: all sixty, or those that keep the rings in line. */
  readonly group: readonly Mat3[];
  /** Per cut, whether it stops at the rings (see `Rings`), and per wall whether it holds one. */
  private readonly ringed: { readonly family: number; readonly cuts: number } | null;
  /** Where parts carry rings of their own (see `Petals`): the cuts of those parts, which of them win over which, and the ring cuts another part's cut stands in for. */
  private readonly petals: { readonly cuts: readonly number[]; readonly wins: ReadonlySet<string>; readonly loses: ReadonlySet<string>; readonly same: ReadonlySet<number> } | null;
  /** Stickers by where they are when solved. */
  private readonly slots = new Map<string, number>();
  private readonly slotColor: number[] = [];
  private readonly slotAt: Vec3[] = [];
  private readonly slotTurned: (Int32Array | null)[] = [];
  private readonly cache = new Map<number, Relation>();

  constructor(readonly spec: PuzzleSpec) {
    const walls: Wall[] = [];
    const axes: Axis[] = [];
    spec.families.forEach((f, family) => {
      for (const x of f.axes) {
        const cuts = f.cuts.map((surface, layer) => walls.push({ a: x.a, surface, family, layer, axis: axes.length, within: -1, also: -1 }) - 1);
        axes.push({ name: x.name, a: x.a, family, cuts });
      }
    });
    this.axes = axes;
    this.cutCount = walls.length;
    this.words = Math.ceil(walls.length / 32);
    for (const s of spec.splits ?? []) {
      const real = walls.slice(0, this.cutCount);
      const made: Wall[] = [];
      axes.forEach((x) => {
        if (x.family !== s.family) return;
        const within = x.cuts[s.layer];
        for (const angle of s.angles) {
          const m = rotationByAngle(x.a, angle);
          for (const j of real) {
            if (j.a === x.a || dot(j.a, x.a) < -0.99 || (s.of !== undefined && j.family !== s.of) || (s.cos !== undefined && Math.abs(dot(j.a, x.a) - s.cos) > 1e-3)) continue;
            const a = mat3Vec(m, j.a);
            // Already a cut there?
            if ([...walls, ...made].some((q) => (q.within < 0 || q.within === within) && q.surface === j.surface && dot(q.a, a) > 1 - 1e-7)) continue;
            made.push({ a, surface: j.surface, family: j.family, layer: j.layer, axis: -1, within, also: -1 });
          }
        }
      });
      if (!s.shared) walls.push(...made);
      else {
        made.forEach((q, i) =>
          made.slice(i + 1).forEach((r) => {
            if (q.surface === r.surface && dot(q.a, r.a) > 1 - 1e-7 && overlap(walls[q.within], walls[r.within])) walls.push({ ...q, also: r.within });
          }),
        );
      }
    }
    const { rings } = spec;
    this.ringed = rings ?? null;
    if (rings) {
      for (const x of axes) {
        if (x.family !== rings.family) continue;
        const to = rings.lined(x.a);
        for (let k = 0; k < rings.order; k++) {
          const a = mat3Vec(rotationByAngle(x.a, (2 * Math.PI * k) / rings.order), to);
          walls.push({ a, surface: spec.families[rings.cuts].cuts[0], family: rings.cuts, layer: 0, axis: -1, within: x.cuts[0], also: -1 });
        }
      }
    }
    this.petals = this.addPetals(walls, axes);
    this.walls = walls;
    this.group = !rings
      ? this.petals
        ? // Those that take every part into one of its own kind.
          GROUP.filter((g) => axes.every((x) => axes.some((y) => y.family === x.family && dot(mat3Vec(g, x.a), y.a) > 1 - 1e-6)))
        : GROUP
      : GROUP.filter((g) => axes.every((x) => x.family !== rings.family || dot(rings.lined(mat3Vec(g, x.a)), mat3Vec(g, rings.lined(x.a))) > 1 - 1e-6));

    const faceOf = axes.map((x) => spec.solid.faces.find((f) => dot(f.n, x.a) > 1 - 1e-6));
    this.flowers = spec.flowers
      ? {
          sides: faceOf.map((f) => f!.corners.length),
          near: faceOf.map((f) => faceOf.flatMap((g, j) => (g !== f && f!.corners.filter((p) => g!.corners.some((q) => length(sub(p, q)) < 1e-6)).length === 2 ? [j] : []))),
        }
      : null;

    const { shapes, pieces } = stored('pieces', () => this.findPieces());
    this.shapes = shapes;
    this.pieces = pieces;
    this.solvedIds = Int32Array.from(pieces, (p) => this.table.intern(p.orientation));
    pieces.forEach((p) =>
      (shapes[p.shape].bare ? [] : shapes[p.shape].middles).forEach((m, k) => {
        const at = mat3Vec(p.orientation, m);
        this.slots.set(slotKey(at), this.slotColor.push(p.colors[k]) - 1);
        this.slotAt.push(at);
      }),
    );
    this.neighbours = stored('neighbours', () => (this.petals ? axes.map((x, i) => x.cuts.map((_, layer) => this.findNeighbours(i, layer))) : this.findAllNeighbours(this.carried(GROUP, this.cutCount))));
  }

  private addPetals(walls: Wall[], axes: readonly Axis[]): Model['petals'] {
    const { petals } = this.spec;
    if (!petals) return null;
    const mine = axes.filter((x) => x.family === petals.family);
    const [wins, loses] = [new Set<string>(), new Set<string>()];
    for (const x of mine) {
      for (const y of mine) {
        if (x === y || !overlap(walls[x.cuts[0]], walls[y.cuts[0]])) continue;
        (petals.owner(x.a, y.a) ? wins : loses).add(`${x.cuts[0]},${y.cuts[0]}`);
      }
    }
    const same = new Set<number>();
    for (const x of mine) {
      const to = petals.lined(x.a);
      const [within] = x.cuts;
      for (let k = 0; k < petals.order; k++) {
        const a = mat3Vec(rotationByAngle(x.a, (2 * Math.PI * k) / petals.order), to);
        const i = walls.push({ a, surface: walls[within].surface, family: petals.family, layer: 0, axis: -1, within, also: -1 }) - 1;
        if (mine.some((y) => loses.has(`${within},${y.cuts[0]}`) && dot(y.a, a) > 1 - 1e-7)) same.add(i);
      }
    }
    return { cuts: mine.map((x) => x.cuts[0]), wins, loses, same };
  }

  /** The part with a ring whose pieces are at a place: the winner, where two overlap. -1: none. */
  private holder(isIn: (wall: number) => boolean): number {
    let best = -1;
    for (const c of this.petals!.cuts) if (isIn(c) && (best < 0 || this.petals!.wins.has(`${c},${best}`))) best = c;
    return best;
  }

  /** The part with a ring that a shape belongs to when solved, by its cut, or -1. */
  heldBy(inside: readonly number[]): number {
    return this.petals ? this.holder((i) => inside.includes(i)) : -1;
  }

  /** Do the colour fields end at such a part? */
  isWhole(inside: readonly number[]): boolean {
    return !!this.spec.petals?.whole && this.heldBy(inside) >= 0;
  }

  /** `applies` where parts carry rings: only the winner's ring goes on in a part, and only the cuts of parts that win over it. */
  private petalApplies(i: number, isIn: (wall: number) => boolean, h: number): boolean {
    const { wins, cuts, same } = this.petals!;
    const q = this.walls[i];
    if (q.axis < 0) return cuts.includes(q.within) ? q.within === h && !same.has(i) : h < 0 && isIn(q.within);
    if (h < 0 || i === h) return true;
    return cuts.includes(i) && !wins.has(`${h},${i}`);
  }

  /** Does a wall go on inside the part a cell is in? The cuts of other parts end at a ring. */
  private applies(i: number, isIn: (wall: number) => boolean): boolean {
    if (this.petals) return this.petalApplies(i, isIn, this.holder(isIn));
    const q = this.walls[i];
    if ((q.within >= 0 && !isIn(q.within)) || (q.also >= 0 && !isIn(q.also))) return false;
    if (!this.ringed || q.within >= 0 || q.family !== this.ringed.cuts) return true;
    return !this.holdsRing(isIn);
  }

  private holdsRing(isIn: (wall: number) => boolean): boolean {
    return this.axes.some((x) => x.family === this.ringed!.family && isIn(x.cuts[0]));
  }

  /** Is a piece inside a part cut as a ring? Cuts that end there never line up with all of it. */
  ringHolds(r: Relation): boolean {
    return !!this.ringed && this.holdsRing((w) => (r.inside[w >> 5] & (1 << (w & 31))) !== 0);
  }

  /** The colour field that now shows at a place. */
  fieldAt(p: Vec3): number {
    return fieldAt(this.spec.solid, p);
  }

  /** Where each rotation takes each wall, or each of the first `n`. */
  private carried(group: readonly Mat3[], n = this.walls.length): number[][] {
    const walls = this.walls.slice(0, n);
    return group.map((g) => {
      const moved = walls.map((q) => mat3Vec(g, q.a));
      const real = moved.map((a, i) => (i < this.cutCount ? this.wallAt(a, walls[i], -1, -1) : -1));
      return moved.map((a, i) => (i < this.cutCount ? real[i] : real[walls[i].within] < 0 ? -1 : this.wallAt(a, walls[i], real[walls[i].within], walls[i].also < 0 ? -1 : real[walls[i].also])));
    });
  }

  private findPieces(): { readonly shapes: readonly Shape[]; readonly pieces: readonly Piece[] } {
    const { spec } = this;
    const cells = this.findCells();
    const shapes: Shape[] = [];
    const pieces: Piece[] = [];
    const to = this.carried(this.group);
    // What is in a part with a ring may be the same as what is in another one, or further round in its own.
    const rounds = new Map<number, { readonly group: readonly Mat3[]; readonly to: readonly (readonly number[])[] }>();
    const roundFrom = (cut: number) => {
      let r = rounds.get(cut);
      if (!r) {
        const group = this.petalTurns(cut);
        rounds.set(cut, (r = { group, to: this.carried(group) }));
      }
      return r;
    };
    const keyed = new Map<string, Cell[]>();
    for (const c of cells) keyed.set(c.key, [...(keyed.get(c.key) ?? []), c]);
    const done = new Set<Cell>();
    for (const c of cells) {
      if (done.has(c)) continue;
      const index = shapes.length;
      const mine: Piece[] = [];
      const whole = this.isWhole(c.inside);
      const by = whole ? roundFrom(this.heldBy(c.inside)) : { group: this.group, to };
      by.group.forEach((g, gi) => {
        const key = this.keyOf(c.inside.map((i) => by.to[gi][i]));
        const at = mat3Vec(g, c.center);
        const hit = keyed.get(key)?.find((q) => whole || length(sub(q.center, at)) < 1e-3);
        if (!hit && !this.petals) throw new Error(`${spec.id}: a piece has no counterpart`);
        if (!hit || done.has(hit)) return;
        done.add(hit);
        const colors = whole ? hit.faces : c.faces.map((f, k) => {
          const m = mat3Vec(g, c.middles[k]);
          const face = spec.solid.faces.findIndex((q) => dot(q.n, mat3Vec(g, spec.solid.faces[f].n)) > 1 - 1e-6);
          return spec.colorOf ? spec.colorOf(face, m) : face;
        });
        mine.push({ shape: index, orientation: g, center: at, colors });
      });
      shapes.push(this.makeShape(c, keyed.get(c.key)!, mine.length, index));
      pieces.push(...mine);
    }
    return { shapes, pieces };
  }

  /** Every rotation that takes the part with a ring inside this cut, and that ring, into another one or itself. */
  private petalTurns(cut: number): Mat3[] {
    const { family, order, lined } = this.spec.petals!;
    const frame = ({ a }: { readonly a: Vec3 }): Mat3 => {
      const u = normalize(sub(lined(a), scale(a, dot(lined(a), a))));
      const w = cross(a, u);
      return [u[0], w[0], a[0], u[1], w[1], a[1], u[2], w[2], a[2]];
    };
    const back = mat3Transpose(frame(this.walls[cut]));
    return this.axes
      .filter((x) => x.family === family)
      .flatMap((x) => Array.from({ length: order }, (_, k) => mat3Mul(rotationByAngle(x.a, (2 * Math.PI * k) / order), mat3Mul(frame(x), back))));
  }

  /** Layers a player can turn at an axis: its cuts, then its flower alone. */
  layersOf(axis: number): number {
    return this.axes[axis].cuts.length + (this.flowers ? 1 : 0);
  }

  isFlower(axis: number, layer: number): boolean {
    return !!this.flowers && layer === this.axes[axis].cuts.length;
  }

  private keyOf(inside: readonly number[]): string {
    return [...inside].sort((a, b) => a - b).join(',');
  }

  private wallAt(a: Vec3, like: Wall, within: number, also: number): number {
    const i = this.walls.findIndex((q) => q.surface === like.surface && ((q.within === within && q.also === also) || (q.within === also && q.also === within)) && dot(q.a, a) > 1 - 1e-6);
    // Rings need not lie alike.
    if (i < 0 && !this.petals) throw new Error(`${this.spec.id}: the cuts are not symmetric`);
    return i;
  }

  /** Signed distance to a wall, negative inside. */
  dist(wall: number, p: Vec3): number {
    const q = this.walls[wall];
    return cutDistance(q.surface, q.a, p);
  }

  /** The walls a point is inside of, or null on a cut. */
  private side(p: Vec3): number[] | null {
    const out: number[] = [];
    if (this.petals) {
      const d = this.walls.map((_, i) => this.dist(i, p));
      const raw = (i: number) => d[i] < 0;
      const h = this.holder(raw);
      for (let i = 0; i < d.length; i++) {
        if (!this.petalApplies(i, raw, h)) continue;
        if (Math.abs(d[i]) < 1e-6) return null;
        if (d[i] < 0) out.push(i);
      }
      return out;
    }
    const isIn = (i: number) => out.includes(i);
    for (let i = 0; i < this.walls.length; i++) {
      if (!this.applies(i, isIn)) continue;
      const d = this.dist(i, p);
      if (Math.abs(d) < 1e-6) return null;
      if (d < 0) out.push(i);
    }
    return out;
  }

  private readonly grids = new Map<number, { pts: Vec3[]; tris: number[][] }>();

  /** The grid of one face: fans of triangles from its middle to its sides. */
  private grid(face: number, n: number): { readonly pts: readonly Vec3[]; readonly tris: readonly number[][] } {
    const known = this.grids.get(1000 * n + face);
    if (known) return known;
    const { corners, n: normal, d } = this.spec.solid.faces[face];
    const o = scale(normal, d);
    const tris: number[][] = [];
    const pts: Vec3[] = [o];
    const sides = corners.length;
    // Ring i has i points a fan; the last of a fan is the first of the next.
    const at = (c: number, i: number, j: number) => (i === 0 ? 0 : 1 + (sides * i * (i - 1)) / 2 + ((c * i + j) % (sides * i)));
    for (let i = 1; i <= n; i++) {
      corners.forEach((a, c) => {
        const b = corners[(c + 1) % sides];
        for (let j = 0; j < i; j++) pts.push(add(o, add(scale(sub(a, o), (i - j) / n), scale(sub(b, o), j / n))));
      });
    }
    for (let c = 0; c < sides; c++) {
      for (let i = 0; i < n; i++) {
        for (let j = 0; j <= i; j++) {
          tris.push([at(c, i, j), at(c, i + 1, j), at(c, i + 1, j + 1)]);
          if (j < i) tris.push([at(c, i, j), at(c, i + 1, j + 1), at(c, i, j + 1)]);
        }
      }
    }
    const made = { pts, tris };
    this.grids.set(1000 * n + face, made);
    return made;
  }

  private findCells(): Cell[] {
    const n = this.spec.grid ?? 36;
    const pts: Vec3[] = [];
    const keys: (string | null)[] = [];
    const known = new Map<string, number>();
    const parent: number[] = [];
    const root = (i: number): number => {
      let r = i;
      while (parent[r] !== r) r = parent[r] = parent[parent[r]];
      return r;
    };
    const visit = (p: Vec3) => {
      const k = slotKey(p);
      const hit = known.get(k);
      if (hit !== undefined) return hit;
      const s = this.side(p);
      const id = pts.push(p) - 1;
      keys.push(s ? this.keyOf(s) : null);
      parent.push(id);
      known.set(k, id);
      return id;
    };
    const onFace: number[][] = [];
    this.spec.solid.faces.forEach((_, f) => {
      const g = this.grid(f, n);
      const ids = g.pts.map(visit);
      onFace.push(ids);
      for (const t of g.tris) {
        for (let e = 0; e < 3; e++) {
          const [a, b] = [ids[t[e]], ids[t[(e + 1) % 3]]];
          if (keys[a] !== null && keys[a] === keys[b]) parent[root(a)] = root(b);
        }
      }
    });
    // Where cuts run along the grid a point can be cut off from its own piece: join parts with a clear line between them.
    onFace.forEach((ids) => {
      const parts = new Map<string, Map<number, number[]>>();
      for (const i of ids) {
        if (keys[i] === null) continue;
        let m = parts.get(keys[i]!);
        if (!m) parts.set(keys[i]!, (m = new Map()));
        const r = root(i);
        const l = m.get(r);
        if (l) l.push(i);
        else m.set(r, [i]);
      }
      for (const [key, m] of parts) {
        const lists = [...m.values()].sort((a, b) => b.length - a.length);
        for (let x = 1; x < lists.length; x++) {
          for (let y = 0; y < x; y++) {
            const near = lists[x].slice(0, 40).map((i) => [i, lists[y].reduce((a, b) => (length(sub(pts[b], pts[i])) < length(sub(pts[a], pts[i])) ? b : a))]);
            const [i, j] = near.reduce((a, b) => (length(sub(pts[b[0]], pts[b[1]])) < length(sub(pts[a[0]], pts[a[1]])) ? b : a));
            const clear = Array.from({ length: 15 }, (_, k) => add(scale(pts[i], (k + 1) / 16), scale(pts[j], (15 - k) / 16))).every((p) => {
              const sides = this.side(p);
              return sides && this.keyOf(sides) === key;
            });
            if (clear) parent[root(i)] = root(j);
          }
        }
      }
    });
    const groups = new Map<number, Vec3[][]>();
    onFace.forEach((ids, f) => {
      for (const i of ids) {
        if (keys[i] === null) continue;
        const r = root(i);
        let g = groups.get(r);
        if (!g) groups.set(r, (g = []));
        (g[f] ??= []).push(pts[i]);
      }
    });
    const mean = (list: readonly Vec3[]) => scale(list.reduce(add, [0, 0, 0] as Vec3), 1 / list.length);
    return [...groups].map(([r, g]) => {
      // A face only touched along its rim is not shown.
      const faces = Object.keys(g)
        .map(Number)
        .filter((f) => g[f].some((p) => this.spec.solid.faces.every((q, k) => k === f || dot(q.n, p) < q.d - 1e-6)));
      const key = keys[r]!;
      const all = faces.flatMap((f) => g[f]);
      const center = mean(all);
      const reach = all.reduce((m, p) => Math.max(m, length(sub(p, center))), 0);
      const inside = key ? key.split(',').map(Number) : [];
      if (this.isWhole(inside)) return { key, inside, faces: [this.fieldAt(this.walls[this.heldBy(inside)].a)], center, middles: [center], reach };
      return { key, inside: key ? key.split(',').map(Number) : [], faces, center, middles: faces.map((f) => mean(g[f])), reach };
    });
  }

  private makeShape(c: Cell, twins: readonly Cell[], count: number, index: number): Shape {
    const { spec } = this;
    const solid = spec.solid;
    const isIn = new Set(c.inside);
    // Walls that apply to this cell: the real ones, and splits inside a cut that holds it.
    const reach = c.reach + 0.1;
    const near = this.walls
      .map((_, i) => i)
      .filter((i) => this.applies(i, (w) => isIn.has(w)) && Math.abs(this.dist(i, c.center)) < reach + 1.2 - spec.core);
    const out: number[] = [];
    const least = this.walls.map(() => Infinity);
    const bounds = new Set<number>();
    /** On a ball the points lie on the ball itself, not on the flat faces between its fields' corners. */
    let ballR = 0;
    const keep = (p: Vec3, on: readonly number[] = []): void => {
      if (depth(solid, p) > 1 + 1e-7) return;
      const ds = near.map((i) => this.dist(i, p));
      for (let k = 0; k < near.length; k++) if (isIn.has(near[k]) ? ds[k] > ON : ds[k] < -ON) return;
      if (twins.length > 1) {
        // Several pieces are on the same side of every cut: the one it is nearest to.
        const dir = normalize(p);
        const best = twins.reduce((a, b) => (dot(normalize(b.center), dir) > dot(normalize(a.center), dir) + 1e-9 ? b : a));
        if (best !== c) return;
      }
      ds.forEach((d, k) => (least[near[k]] = Math.min(least[near[k]], Math.abs(d))));
      on.forEach((i) => bounds.add(i));
      if (ballR) p = scale(p, ballR / length(p));
      out.push(p[0], p[1], p[2]);
    };
    const n = 14;
    for (let level = 0; level <= LEVELS; level++) {
      const s = 1 - ((1 - spec.core) * level) / LEVELS;
      if (solid.ball) ballR = s * solid.radius;
      solid.faces.forEach((face, f) => {
        // Faces it does not show can only matter far from here.
        if (!c.faces.includes(f) && !c.faces.some((g) => dot(solid.faces[g].n, face.n) > 0.6)) return;
        const { pts: top, tris: every } = this.grid(f, n);
        const pts = top.map((p) => scale(p, s));
        // Only the part of the face round this piece matters; one step of the grid is less than 0.1.
        const close = top.map((p) => length(sub(p, c.center)) < reach);
        if (!close.includes(true)) return;
        const tris = every.filter((t) => close[t[0]] || close[t[1]] || close[t[2]]);
        const used = new Set(tris.flat());
        const d = pts.map((p, i) => (used.has(i) ? near.map((k) => this.dist(k, p)) : []));
        if (level % 2 === 0) pts.forEach((p, i) => close[i] && keep(p));
        const solve = (p: Vec3, a: number, b: number): Vec3 | null => {
          let q = p;
          for (let it = 0; it < 12; it++) {
            const [ga, gb] = [this.dist(a, q), this.dist(b, q)];
            if (Math.abs(ga) < 1e-12 && Math.abs(gb) < 1e-12) return q;
            const inPlane = (i: number) => {
              const g = cutNormal(this.walls[i].surface, this.walls[i].a, q);
              return [dot(g, face.u), dot(g, face.w)];
            };
            const [[a0, a1], [b0, b1]] = [inPlane(a), inPlane(b)];
            const det = a0 * b1 - a1 * b0;
            if (Math.abs(det) < 1e-9) return null;
            const [x, y] = [(-ga * b1 + gb * a1) / det, (-gb * a0 + ga * b0) / det];
            q = add(q, add(scale(face.u, x), scale(face.w, y)));
          }
          return length(sub(q, p)) < 0.3 ? q : null;
        };
        const seen = new Set<string>();
        for (const t of tris) {
          const crossed: number[] = [];
          for (let k = 0; k < near.length; k++) {
            const [x, y, z] = [d[t[0]][k], d[t[1]][k], d[t[2]][k]];
            if (Math.min(x, y, z) < 0 && Math.max(x, y, z) >= 0) crossed.push(k);
          }
          for (const k of crossed) {
            for (let e = 0; e < 3; e++) {
              const [i, j] = [t[e], t[(e + 1) % 3]];
              if (i > j || d[i][k] < 0 === d[j][k] < 0) continue;
              // Where the grid line meets the cut.
              let [lo, hi] = [pts[i], pts[j]];
              const sign = d[i][k] < 0;
              for (let it = 0; it < 40; it++) {
                const m = scale(add(lo, hi), 0.5);
                if (this.dist(near[k], m) < 0 === sign) lo = m;
                else hi = m;
              }
              keep(scale(add(lo, hi), 0.5), [near[k]]);
            }
          }
          for (let x = 0; x < crossed.length; x++) {
            for (let y = x + 1; y < crossed.length; y++) {
              const q = solve(scale(add(pts[t[0]], add(pts[t[1]], pts[t[2]])), 1 / 3), near[crossed[x]], near[crossed[y]]);
              if (!q) continue;
              const id = `${crossed[x]},${crossed[y]},${slotKey(q)}`;
              if (seen.has(id)) continue;
              seen.add(id);
              keep(q, [near[crossed[x]], near[crossed[y]]]);
            }
          }
        }
      });
    }
    const total = out.length / 3;
    if (!total) throw new Error(`${spec.id}: no samples on shape ${index}`);
    let mid: Vec3 = [0, 0, 0];
    for (let i = 0; i < out.length; i += 3) mid = add(mid, [out[i] / total, out[i + 1] / total, out[i + 2] / total]);
    let radius = 0;
    for (let i = 0; i < out.length; i += 3) radius = Math.max(radius, Math.hypot(out[i] - mid[0], out[i + 1] - mid[1], out[i + 2] - mid[2]));
    const { overhang } = spec;
    const at = overhang && V.find((v) => dot(v.a, c.center) > overhang.plane)?.a;
    const cap = at && length(sub(normalize(c.center), at)) < 1e-3 ? at : null;
    const knob = (spec.knob && V.find((v) => length(sub(normalize(c.center), v.a)) < 1e-3)?.a) || null;
    const buried = !!at && !cap;
    const middleOf = this.axes.findIndex((x) => length(sub(normalize(c.center), x.a)) < 1e-3);
    const family = middleOf < 0 ? -1 : this.axes[middleOf].family;
    const absent = !!spec.open?.families.includes(family) || (!!spec.traced && c.faces.length < 3);
    return {
      name: `${c.faces.length}-colour ${count}`,
      absent,
      middleOf,
      cap,
      buried,
      knob,
      bare: buried || !!knob || absent || !!spec.open?.plain?.includes(family),
      inside: c.inside,
      outside: near.filter((i) => !isIn.has(i) && least[i] < 0.06),
      bounds: [...bounds],
      faces: c.faces,
      center: c.center,
      middles: c.middles,
      count,
      pts: Float64Array.from(out, short),
      mid,
      radius,
    };
  }

  /** How a piece of `shape`, turned to orientation `id`, lies to every cut. */
  relation(shape: number, id: number): Relation {
    const key = id * this.shapes.length + shape;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const s = this.shapes[shape];
    const m = this.table.get(id);
    const back = mat3Transpose(m);
    const inside = new Int32Array(this.words);
    const across = new Int32Array(this.words);
    const mid = mat3Vec(m, s.mid);
    const { pts } = s;
    for (let k = 0; k < this.cutCount; k++) {
      const q = this.walls[k];
      const far = cutDistance(q.surface, q.a, mid);
      if (far - s.radius > SLACK) continue;
      let isIn = far + s.radius < -SLACK;
      if (!isIn) {
        // The cut in the piece's own frame, which saves turning every point.
        const a = mat3Vec(back, q.a);
        let low = false;
        let high = false;
        for (let i = 0; i < pts.length && !(low && high); i += 3) {
          const d = cutDistance(q.surface, a, [pts[i], pts[i + 1], pts[i + 2]]);
          if (d < -SLACK) low = true;
          else if (d > SLACK) high = true;
        }
        if (low && high) across[k >> 5] |= 1 << (k & 31);
        isIn = low && !high;
      }
      if (isIn) inside[k >> 5] |= 1 << (k & 31);
    }
    let protrudes = false;
    for (let i = 0; i < pts.length && !protrudes; i += 3) protrudes = depth(this.spec.solid, mat3Vec(m, [pts[i], pts[i + 1], pts[i + 2]])) > 1.01;
    const r = { inside, across, protrudes };
    this.cache.set(key, r);
    return r;
  }

  /**
   * Per axis and layer, the cuts its pieces come across as they turn: found for the first axis of each family and carried
   * to the others by the rotations. If one cut meets another, the other meets it.
   */
  private findAllNeighbours(to: readonly (readonly number[])[]): Int32Array[][] {
    const first = this.spec.families.map((_, f) => this.axes.findIndex((x) => x.family === f));
    const found = first.map((i) => this.axes[i].cuts.map((_, layer) => this.findNeighbours(i, layer)));
    const out = this.axes.map((x) => {
      const g = GROUP.findIndex((m) => dot(mat3Vec(m, this.axes[first[x.family]].a), x.a) > 1 - 1e-6);
      return found[x.family].map((from) => {
        const moved = new Int32Array(this.words);
        for (let i = 0; i < this.cutCount; i++) if (from[i >> 5] & (1 << (i & 31))) moved[to[g][i] >> 5] |= 1 << (to[g][i] & 31);
        return moved;
      });
    });
    const meets = out.map((l) => l.map((w) => w.slice()));
    this.axes.forEach((x, i) =>
      x.cuts.forEach((_, layer) =>
        this.axes.forEach((y, j) =>
          y.cuts.forEach((other, l2) => {
            const mine = x.cuts[layer];
            if (i !== j && meets[j][l2][mine >> 5] & (1 << (mine & 31))) out[i][layer][other >> 5] |= 1 << (other & 31);
          }),
        ),
      ),
    );
    return out;
  }

  private findNeighbours(axis: number, layer: number): Int32Array {
    const x = this.axes[axis];
    // A few odd angles both ways, at which no cut lines up.
    const turns = [0.2972, 0.8113, 1.3391].flatMap((t) => [t, -t]).map((t) => this.table.intern(rotationByAngle(x.a, t)));
    const out = new Int32Array(this.words);
    const bit = x.cuts[layer];
    this.pieces.forEach((p, i) => {
      if (!(this.relation(p.shape, this.solvedIds[i]).inside[bit >> 5] & (1 << (bit & 31)))) return;
      for (const turn of turns) {
        const r = this.relation(p.shape, this.table.mul(turn, this.solvedIds[i]));
        for (let w = 0; w < this.words; w++) out[w] |= r.across[w];
      }
    });
    for (const c of x.cuts) out[c >> 5] &= ~(1 << (c & 31));
    return out;
  }

  // ---------------------------------------------------------------- stickers by place, for telling a solved puzzle

  get stickerCount(): number {
    return this.slotColor.length;
  }

  /** Pieces that show. */
  get visibleCount(): number {
    return this.pieces.filter((p) => !this.shapes[p.shape].buried && !this.shapes[p.shape].absent).length;
  }

  slotOf(p: Vec3): number {
    const k = this.slots.get(slotKey(p));
    if (k !== undefined) return k;
    return this.slotAt.findIndex((q) => length(sub(p, q)) < 1e-3);
  }

  slotColorAt(slot: number): number {
    return this.slotColor[slot];
  }

  /** Where rotation g takes every sticker place. */
  turnedSlots(g: number): Int32Array {
    return (this.slotTurned[g] ??= Int32Array.from(this.slotAt, (p) => this.slotOf(mat3Vec(GROUP[g], p))));
  }
}

/** The model of a puzzle as it is, with what is stored for it. */
export const modelOf = (spec: PuzzleSpec): Model => forPuzzle(spec.id, () => new Model(spec));

/** Do two parts of a ball reach into each other? Of other solids nothing is ruled out. */
const overlap = (a: Wall, b: Wall): boolean =>
  a.surface.kind !== 'cone' || b.surface.kind !== 'cone' || a.surface.t !== 0 || b.surface.t !== 0 || Math.acos(Math.min(1, dot(a.a, b.a))) < a.surface.w + b.surface.w;

const slotKey = (p: Vec3): string => `${Math.round(p[0] * 1e5) + 0},${Math.round(p[1] * 1e5) + 0},${Math.round(p[2] * 1e5) + 0}`;

/** A frame square to a direction. */
export function basis(a: Vec3): [Vec3, Vec3] {
  const u = normalize(cross(Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], a));
  return [u, cross(a, u)];
}
