/** The pieces of a puzzle: the parts its cuts divide the body into, found by sampling, with the points that decide what can turn. */

import { forPuzzle, stored } from '../render/modelStore';
import { IDENTITY3, type Mat3, type Vec3, add, axisAngleMat3, dot, mat3Mul, mat3Transpose, mat3Vec, scale } from '../puzzle/vec';
import { BARE, type RemoldId } from './ids';
import { type Face, type Grip, type Post, type Region, type Side, type Spec } from './spec';
import { type Surf, gap, moved } from './surface';

export interface Spot {
  readonly p: Vec3;
  readonly face: number;
}

export interface Piece {
  /** The side of every cut the piece is on, before the turns that are part of the solved shape. */
  readonly sides: readonly Side[];
  /** The cuts round the piece where it is in the solved shape. */
  readonly cuts: readonly { readonly s: Surf; readonly side: Side }[];
  /** Points at its extremes, all a little inside. */
  readonly hull: readonly Vec3[];
  /** Points on the outside of the puzzle. */
  readonly spots: readonly Spot[];
  readonly center: Vec3;
  /** Body faces it shows, with the middle of its part of each. */
  readonly sites: readonly { readonly face: number; readonly at: Vec3; readonly color: number }[];
  readonly posts: readonly Post[];
}

/** A piece without what refers to the puzzle's own surfaces, and the turn that is part of the solved shape. */
type FoundPiece = Omit<Piece, 'cuts' | 'posts'> & { readonly home: Mat3 | null };

/** Points closer to a cut than this belong to no piece. */
export const MARGIN = 2e-3;

/** `count` directions spread evenly. */
export function directions(count: number): Vec3[] {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i): Vec3 => {
    const y = 1 - (2 * i + 1) / count;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(golden * i) * r, y, Math.sin(golden * i) * r];
  });
}

/** Where a point of the body lies: its distance to the outside (negative inside) and the nearest face. */
export interface Under {
  readonly h: number;
  readonly face: number;
}

/** How deep a point is in a layer (negative outside it). */
export function depthIn(g: Pick<Grip, 'region' | 'also'>, p: Vec3): number {
  const inside = (r: Region) => r.reduce((least, [s, side]) => Math.min(least, gap(s, p) * side), Infinity);
  return g.also ? Math.max(inside(g.region), ...g.also.map(inside)) : inside(g.region);
}

export class Model {
  /** The faces of the body, then those of the notches. */
  readonly faces: readonly Face[];
  readonly pieces: readonly Piece[];
  /** The body lies within this of its middle. */
  readonly radius: number;
  /** The distinct axes, for the names on the stage. */
  readonly ends: ReadonlyArray<{ readonly axis: Vec3; readonly grips: readonly number[] }>;
  private readonly undo: readonly { readonly back: Mat3; readonly turn: Mat3; readonly region: ReadonlyArray<readonly [Surf, Side]> }[];
  private readonly byKey = new Map<string, number>();

  constructor(readonly spec: Spec) {
    this.faces = [...spec.body, ...(spec.notches ?? []).flat()];
    this.undo = (spec.pre ?? []).map((t) => {
      const turn = axisAngleMat3(t.axis, (t.degrees * Math.PI) / 180);
      return { turn, back: mat3Transpose(turn), region: t.region.map(([i, side]) => [spec.cuts[i], side] as const) };
    }).reverse();

    const { radius, pieces } = stored('pieces', () => this.findPieces());
    this.radius = radius;
    this.pieces = pieces.map(({ home, ...p }): Piece => ({
      ...p,
      cuts: spec.cuts.flatMap((s, i) => (spec.within?.[i]?.(p.sides) === false ? [] : [{ s: home ? moved(s, home) : s, side: p.sides[i] }])),
      posts: spec.posts?.(p.sides) ?? [],
    }));
    this.pieces.forEach((p, i) => this.byKey.set(p.sides.join(), i));

    const ends: { axis: Vec3; grips: number[] }[] = [];
    spec.grips.forEach((g, i) => {
      const at = ends.find((e) => dot(e.axis, g.axis) > 0.9999);
      if (at) at.grips.push(i);
      else ends.push({ axis: g.axis, grips: [i] });
    });
    this.ends = ends;
  }

  /** Samples the body: what of it lies on which side of every cut. */
  private findPieces(): { readonly radius: number; readonly pieces: readonly FoundPiece[] } {
    const { spec } = this;
    const middle = spec.middle ?? ([0, 0, 0] as Vec3);
    // On a puzzle with tunnels through it the middle is not part of the body.
    const isHollow = this.under(add(middle, [0.001, 0.002, 0.003])).h >= 0;
    const rays = directions(spec.fine ? 26000 : 9000).flatMap((d) => {
      // Outwards from the middle to where the body ends, or inwards from outside.
      let [a, b] = [0, 0.1];
      if (isHollow) {
        for (b = 3; b > 0 && this.under(add(middle, scale(d, b - 0.02))).h >= 0; ) b -= 0.02;
        if (b <= 0) return [];
        a = b - 0.02;
      } else while (this.under(add(middle, scale(d, b))).h < 0) [a, b] = [b, b + 0.1];
      for (let i = 0; i < 30; i++) {
        const m = (a + b) / 2;
        if (this.under(add(middle, scale(d, m))).h < 0) a = m;
        else b = m;
      }
      return [{ p: add(middle, scale(d, a)), t: a }];
    });
    const radius = rays.reduce((m, r) => Math.max(m, r.t), 0);

    const found = new Map<string, { sides: Side[]; home: Mat3; points: Vec3[]; spots: Spot[] }>();
    const put = (p: Vec3, face: number | null) => {
      const cell = this.cellOf(p);
      if (!cell || spec.hollow?.(cell.sides)) return;
      const key = cell.sides.join();
      let it = found.get(key);
      if (!it) found.set(key, (it = { ...cell, points: [], spots: [] }));
      it.points.push(p);
      if (face !== null) it.spots.push({ p, face });
    };
    // A corner of the body is no clean sample of either of its faces.
    for (const { p } of rays) put(p, this.faceAt(p));
    const N = spec.fine ? 56 : 38;
    const step = (2 * radius) / N;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        for (let k = 0; k < N; k++) {
          const p: Vec3 = [middle[0] + (i + 0.5) * step - radius, middle[1] + (j + 0.47) * step - radius, middle[2] + (k + 0.53) * step - radius];
          if (this.under(p).h < -MARGIN) put(p, null);
        }
      }
    }
    const dirs = directions(120);
    const pieces = [...found.values()]
      // A single point where many cuts meet is no piece.
      .filter(({ points, spots }) => points.length > 1 || spots.length)
      .map(({ sides, home, points, spots }): FoundPiece => {
        const hull = new Set(dirs.map((d) => points.reduce((a, b) => (dot(b, d) > dot(a, d) ? b : a))));
        const mean = (list: readonly Vec3[]) => scale(list.reduce((a, b) => add(a, b), [0, 0, 0] as Vec3), 1 / list.length);
        const faces = [...new Set(spots.map((s) => s.face))].sort((a, b) => a - b);
        const sites = faces.filter((f) => this.faces[f].color >= 0).map((face) => {
          const at = mean(spots.filter((s) => s.face === face).map((s) => s.p));
          return { face, at, color: spec.tint?.({ face, at }) ?? this.faces[face].color };
        }).filter((s) => s.color >= 0);
        return { sides, home: home === IDENTITY3 ? null : home, hull: [...hull], spots: thin(spots, 40), center: mean(points), sites };
      })
      .sort((a, b) => order(a.center) - order(b.center));
    return { radius, pieces };
  }

  /** The faces that bound the body where a point is, or null if they all do. On a cut it belongs to the larger side. */
  private bounds(p: Vec3): readonly number[] | null {
    const { parts, cuts, within } = this.spec;
    if (!parts) return null;
    const sides: Side[] = [];
    cuts.forEach((s, i) => sides.push(within?.[i]?.(sides) === false || gap(s, p) > 0 ? 1 : -1));
    return parts(sides);
  }

  /** How far a point is outside the body, and the face it is nearest to. */
  under(p: Vec3): Under {
    let h = -Infinity;
    let face = 0;
    const { body, notches = [] } = this.spec;
    const own = this.bounds(p);
    body.forEach((f, i) => {
      if (own && !own.includes(i)) return;
      const g = gap(f.s, p);
      // Of several faces on one surface the point is on the one whose part it is in.
      if (g > h || (g === h && f.only?.every(([s, side]) => gap(s, p) * side > 0))) [h, face] = [g, i];
    });
    let first = body.length;
    for (const notch of notches) {
      let least = Infinity;
      let mine = first;
      notch.forEach((f, i) => {
        const g = gap(f.s, p);
        if (g < least) [least, mine] = [g, first + i];
      });
      if (least > h) [h, face] = [least, mine];
      first += notch.length;
    }
    return { h, face };
  }

  /** The face a point of the outside is on, or null near the edge of one. */
  faceAt(p: Vec3): number | null {
    const { face } = this.under(p);
    const { body, notches = [] } = this.spec;
    const bounds = this.bounds(p);
    if (body.some((f, i) => i !== face && (!bounds || bounds.includes(i)) && f.s !== body[face]?.s && gap(f.s, p) > -MARGIN)) return null;
    if (body[face]?.only?.some(([s]) => Math.abs(gap(s, p)) < MARGIN)) return null;
    let first = body.length;
    for (const notch of notches) {
      const own = face >= first && face < first + notch.length;
      if (own ? notch.some((f, i) => first + i !== face && gap(f.s, p) < MARGIN) : notch.every((f) => gap(f.s, p) > -MARGIN)) return null;
      first += notch.length;
    }
    return face;
  }

  /** The part of the cut-up body a point of the solved puzzle is in, or null if it is on a cut. */
  cellOf(at: Vec3): { sides: Side[]; home: Mat3 } | null {
    let p = at;
    let home: Mat3 = IDENTITY3;
    for (const { back, turn, region } of this.undo) {
      let isIn = true;
      for (const [s, side] of region) {
        const g = gap(s, p) * side;
        if (Math.abs(g) < MARGIN) return null;
        if (g < 0) isIn = false;
      }
      if (!isIn) continue;
      p = mat3Vec(back, p);
      home = home === IDENTITY3 ? turn : mat3Mul(home, turn);
    }
    const sides: Side[] = [];
    const { cuts, within } = this.spec;
    for (let i = 0; i < cuts.length; i++) {
      if (within?.[i]?.(sides) === false) {
        sides.push(1);
        continue;
      }
      const g = gap(cuts[i], p);
      if (Math.abs(g) < MARGIN) return null;
      sides.push(g > 0 ? 1 : -1);
    }
    return { sides, home };
  }

  /** The colour the solved puzzle shows at a point of its outside, or null on a groove, an edge or a hole. */
  colorAt(p: Vec3): number | null {
    const face = this.faceAt(p);
    const cell = face === null ? null : this.cellOf(p);
    const piece = cell ? this.byKey.get(cell.sides.join()) : undefined;
    return piece === undefined ? null : (this.pieces[piece].sites.find((s) => s.face === face)?.color ?? null);
  }

  gripNamed(name: string): number {
    return this.spec.grips.findIndex((g) => g.name === name);
  }

  /** The pieces that can be seen from outside. */
  get outside(): readonly Piece[] {
    return this.pieces.filter((p) => p.sites.length);
  }

  get stickerCount(): number {
    return this.spec.look.paint ? 0 : this.pieces.reduce((n, p) => n + p.sites.length, -(BARE[this.spec.id as RemoldId] ?? 0));
  }
}

/** The model of a puzzle as it is, with what is stored for it (render/modelStore.ts). */
export const modelOf = (spec: Spec): Model => forPuzzle(spec.id, () => new Model(spec));

/** Top to bottom, front to back, right to left: a fixed order that does not depend on the sampling. */
const order = (c: Vec3): number => -(Math.round(c[1] * 50) * 1e6 + Math.round(c[2] * 50) * 1e3 + Math.round(c[0] * 50));

const thin = <T>(list: readonly T[], most: number): T[] => (list.length <= most ? [...list] : Array.from({ length: most }, (_, i) => list[Math.floor((i * list.length) / most)]));
