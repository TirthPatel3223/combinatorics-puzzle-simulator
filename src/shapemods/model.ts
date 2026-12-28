/** The pieces of a puzzle: the parts its cuts divide the body into, found by sampling, with the points that decide what can turn. */

import { forPuzzle, stored } from '../render/modelStore';
import { type Vec3, add, dot, length, normalize, scale } from '../puzzle/vec';
import { patchCount } from './parts';
import type { Face, Side, Spec } from './spec';
import { type Surf, cylinder, gap, reach } from './surface';

export interface Spot {
  readonly p: Vec3;
  readonly face: number;
}

export interface Piece {
  /** For every cut the side the piece is on, 0 where the cut does not exist. */
  readonly sides: readonly (Side | 0)[];
  /** Points at its extremes, all a little inside. */
  readonly hull: readonly Vec3[];
  /** Points on the outside of the puzzle. */
  readonly spots: readonly Spot[];
  readonly center: Vec3;
  /** Body faces it shows. */
  readonly faces: readonly number[];
}

/** The hole down the middle of the outer layers, if the piece is in one of them. */
export const holeOf = ({ hole, bores }: Spec, piece: Piece): Surf | null => bores?.find((b) => b.within.every(([j, side]) => piece.sides[j] === side))?.s ?? (hole && (piece.sides[0] === 1 || piece.sides[1] === -1) ? cylinder([0, 0, 0], [0, 1, 0], hole) : null);

/** Whether a piece belongs to the circle in the middle of an outer layer. */
const inCircle = ({ circle }: Spec, piece: Piece): boolean => !!circle && (piece.sides[0] === 1 || piece.sides[1] === -1) && Math.hypot(piece.center[0], piece.center[2]) < circle;

/** The faces that bound a piece: a sunken circle has its own top and bottom. */
export const bodyOf = (spec: Spec, piece: Piece): readonly Face[] => {
  const { sunk, body } = spec;
  return sunk && inCircle(spec, piece) ? body.map((f) => (f.s.kind === 'plane' && Math.abs(f.s.n[1]) > 0.999 ? { ...f, s: { ...f.s, d: f.s.d - sunk } } : f)) : body;
};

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

export class Model {
  readonly pieces: readonly Piece[];
  /** The fixed part in the middle, if there is one. */
  readonly core: Piece | null;
  /** The body lies within this of its middle. */
  readonly radius: number;
  /** The distinct axes, for the names on the stage. */
  readonly ends: ReadonlyArray<{ readonly axis: Vec3; readonly grips: readonly number[] }>;

  constructor(readonly spec: Spec) {
    ({ radius: this.radius, core: this.core, pieces: this.pieces } = stored('pieces', () => this.findPieces()));

    const ends: { axis: Vec3; grips: number[] }[] = [];
    spec.grips.forEach((g, i) => {
      const at = ends.find((e) => dot(e.axis, g.axis) > 0.9999);
      if (at) at.grips.push(i);
      else ends.push({ axis: g.axis, grips: [i] });
    });
    this.ends = ends;
  }

  /** Samples the body: what of it lies on which side of every cut. */
  private findPieces(): Pick<Model, 'radius' | 'core' | 'pieces'> {
    const { spec } = this;
    const middle = spec.middle ?? ([0, 0, 0] as Vec3);
    const far = (d: Vec3) => {
      let t = Infinity;
      let face = 0;
      spec.body.forEach((f, i) => {
        const r = reach(f.s, middle, d);
        if (r < t) [t, face] = [r, i];
      });
      return { t, face };
    };
    const rays = directions(9000).map((d) => {
      const { t, face } = far(d);
      return { p: add(middle, scale(d, t)), face, t };
    });
    const radius = rays.reduce((m, r) => Math.max(m, r.t), 0);

    const found = new Map<string, { sides: (Side | 0)[]; points: Vec3[]; spots: Spot[] }>();
    const put = (p: Vec3, spot?: Spot) => {
      const sides = this.sidesOf(p);
      if (!sides) return;
      const key = sides.join();
      let it = found.get(key);
      if (!it) found.set(key, (it = { sides, points: [], spots: [] }));
      it.points.push(p);
      if (spot) it.spots.push(spot);
    };
    for (const { p, face } of rays) {
      // A corner of the body is no clean sample of either of its faces.
      const clean = spec.body.every((f, i) => i === face || gap(f.s, p) < -MARGIN);
      if (clean) put(p, { p, face });
      else put(p);
    }
    const N = 38;
    const step = (2 * radius) / N;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        for (let k = 0; k < N; k++) {
          const p: Vec3 = [middle[0] + (i + 0.5) * step - radius, middle[1] + (j + 0.47) * step - radius, middle[2] + (k + 0.53) * step - radius];
          if (spec.body.every((f) => gap(f.s, p) < -MARGIN)) put(p);
        }
      }
    }
    const dirs = directions(120);
    const all = [...found.values()].map(({ sides, points, spots }): Piece => {
      const hull = new Set(dirs.map((d) => points.reduce((a, b) => (dot(b, d) > dot(a, d) ? b : a))));
      const c = points.reduce((a, b) => add(a, b), [0, 0, 0] as Vec3);
      const count = new Map<number, number>();
      for (const s of spots) count.set(s.face, (count.get(s.face) ?? 0) + 1);
      return { sides, hull: [...hull], spots: thin(spots, 60), center: scale(c, 1 / points.length), faces: [...count.keys()].sort((a, b) => a - b) };
    });
    // A part no face shows belongs to the mechanism: the one around its centre is drawn, pockets behind the pieces stay empty.
    const inside = all.filter((p) => !p.spots.length);
    const core = inside.length ? inside.reduce((a, b) => (length(b.center) < length(a.center) ? b : a)) : null;
    const pieces = all.filter((p) => p.spots.length).sort((a, b) => key(a.center) - key(b.center));
    return { radius, core, pieces };
  }

  /** The side of every cut a point is on, or null if it is on a cut. */
  sidesOf(p: Vec3): (Side | 0)[] | null {
    const g = this.spec.cuts.map((c) => gap(c.s, p));
    const sides: (Side | 0)[] = [];
    for (let i = 0; i < g.length; i++) {
      const { within } = this.spec.cuts[i];
      if (within && !within.every(([j, side]) => g[j] * side > 0)) sides.push(0);
      else if (Math.abs(g[i]) < MARGIN) return null;
      else sides.push(g[i] > 0 ? 1 : -1);
    }
    return sides;
  }

  gripNamed(name: string): number {
    return this.spec.grips.findIndex((g) => g.name === name);
  }

  get stickerCount(): number {
    const { look, body, bare = 0 } = this.spec;
    if (look.skin) return 0;
    return this.pieces.reduce((n, p) => n + p.faces.reduce((k, f) => k + patchCount(body[f], p.spots.flatMap((s) => (s.face === f ? [s.p] : []))), 0), -bare);
  }
}

/** The model of a puzzle as it is, with what is stored for it (render/modelStore.ts). */
export const modelOf = (spec: Spec): Model => forPuzzle(spec.id, () => new Model(spec));

/** Front to back, right to left, top to bottom: a fixed order that does not depend on the sampling. */
const key = (c: Vec3): number => Math.round(c[1] * 50) * 1e6 + Math.round(c[2] * 50) * 1e3 + Math.round(c[0] * 50);

const thin = <T>(list: readonly T[], most: number): T[] => (list.length <= most ? [...list] : Array.from({ length: most }, (_, i) => list[Math.floor((i * list.length) / most)]));

export const outward = (v: Vec3): Vec3 => (length(v) > 1e-9 ? normalize(v) : [0, 1, 0]);
