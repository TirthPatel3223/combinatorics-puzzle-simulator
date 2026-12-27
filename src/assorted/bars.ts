/**
 * Bars that run into each other: the six ridges of the 2x2 Frame Pyraminx, which stick out so far that one often cannot turn
 * past the next. Layouts and the search for a way through them are those of the Discrete Pyraminx (src/discretepyraminx), which
 * has the same mechanism; only the shape of a bar is another one.
 */

import { type Layout, barTurnFree } from '../discretepyraminx/bars';
import { CUBE_NORMAL, HALVES, type Slot, TIP_POS, dirIndex, dirVec, faceCentre, faceOfNormal, slotFrame } from '../discretepyraminx/geometry';
import { hullsIntersect } from '../discretepyraminx/gjk';
import { rotationByAngle } from '../curvy/orient';
import { type Mat3, type Vec3, add, mat3Mul, mat3Transpose, mat3Vec, scale, sub } from '../puzzle/vec';
import type { Model } from './model';
import type { State } from './state';

/** Bars at rest touch: each is taken this much smaller about its middle. */
const SHRINK = 0.985;
const PARTS = 12;
const mod = (n: number, m: number) => ((n % m) + m) % m;
const whole = (v: Vec3): Vec3 => [Math.round(v[0]) || 0, Math.round(v[1]) || 0, Math.round(v[2]) || 0];
const flat = (all: readonly Vec3[]) => Float64Array.from(all.flat());

export class Bars {
  /** hits[side][direction][0 anticlockwise, 1 clockwise][other side][its direction]: directions modulo half a turn. */
  readonly hits: readonly boolean[][][][][];
  /** Per piece where its half bar is when solved, or null for the middle. */
  private readonly homes: readonly ({ readonly out: Vec3; readonly tip: Vec3 } | null)[];
  /** The side of the cube a layer's bar is on, or -1. */
  private readonly faces: readonly number[];

  constructor(model: Model, foot: number) {
    this.homes = model.pieces.map((p) => {
      if (p.hidden) return null;
      const k = p.center.reduce((best, x, i) => (Math.abs(x) > Math.abs(p.center[best]) ? i : best), 0);
      const out: Vec3 = [0, 1, 2].map((i) => (i === k ? Math.sign(p.center[i]) : 0)) as unknown as Vec3;
      return { out, tip: [0, 1, 2].map((i) => (i === k ? 0 : Math.sign(p.center[i]))) as unknown as Vec3 };
    });
    this.faces = model.spec.grips.map((g) => (g.middle ? faceOfNormal(whole(g.axis)) : -1));
    this.hits = tableOf(foot);
  }

  slot(state: State, piece: number): Slot | null {
    const home = this.homes[piece];
    if (!home) return null;
    const m = state.matrix(piece);
    const face = faceOfNormal(whole(mat3Vec(m, home.out)));
    return { face, dir: dirIndex(face, whole(mat3Vec(m, home.tip))) };
  }

  /** Per side of the cube the direction of its bar, modulo half a turn. */
  layout(state: State): number[] {
    const out = new Array<number>(6).fill(0);
    this.homes.forEach((_, i) => {
      const s = this.slot(state, i);
      if (s) out[s.face] = mod(s.dir, 4);
    });
    return out;
  }

  clears(state: State, grip: number, steps: number): boolean {
    return this.faces[grip] < 0 || barTurnFree(this.layout(state), this.faces[grip], -steps, this.hits);
  }

  /** The layer of the bar on a side. */
  gripOf(face: number): number {
    return this.faces.indexOf(face);
  }
}

/** How the bars lie on the finished pyramid. */
export const HOME: Layout = CUBE_NORMAL.map((_, f) => mod(HALVES.find((h) => h.home.face === f)!.home.dir, 4));

/** The corners of a half bar in its own place: the tip, the middle of the ridge, and where it ends on both sides. */
export function halfCorners(id: number, foot: number): Vec3[] {
  const h = HALVES[id];
  const tip = TIP_POS[h.tip];
  const mid = CUBE_NORMAL[h.home.face];
  return [tip, mid, ...h.faces.map((f) => add(faceCentre(f), scale(sub(tip, faceCentre(f)), foot)))];
}

const tables = new Map<number, boolean[][][][][]>();
function tableOf(foot: number): boolean[][][][][] {
  let known = tables.get(foot);
  if (known) return known;
  const own = halfCorners(0, foot);
  const middle = scale(own.reduce((a, b) => add(a, b)), 1 / own.length);
  const back = mat3Transpose(slotFrame(HALVES[0].home));
  const local = own.map((p) => mat3Vec(back, add(middle, scale(sub(p, middle), SHRINK))));
  const place = (m: Mat3) => local.map((p) => mat3Vec(m, p));
  const still = CUBE_NORMAL.map((_, face) => Array.from({ length: 8 }, (_, dir) => flat(place(slotFrame({ face, dir })))));
  /** What a half bar sweeps over in an eighth of a turn, in slices. */
  const sweep = (face: number, dir: number, sense: number) => {
    const at = Array.from({ length: PARTS + 1 }, (_, k) => place(mat3Mul(rotationByAngle(CUBE_NORMAL[face], (sense * k * Math.PI) / 4 / PARTS), slotFrame({ face, dir }))));
    return at.slice(1).map((p, k) => flat([...at[k], ...p]));
  };
  known = CUBE_NORMAL.map((_, face) =>
    Array.from({ length: 4 }, (_, dir) =>
      [1, -1].map((sense) => {
        const swept = [dir, dir + 4].flatMap((d) => sweep(face, d, sense));
        return CUBE_NORMAL.map((_, other) =>
          Array.from({ length: 4 }, (_, odir) => other !== face && [odir, odir + 4].some((d) => swept.some((s) => hullsIntersect(s, still[other][d])))),
        );
      }),
    ),
  );
  tables.set(foot, known);
  return known;
}

/** Whether a bar on `face` points along an axis of the cube (0 x, 1 y, 2 z) or lies across it. */
export const pointsTo = (face: number, dir: number): number | null => {
  const v = dirVec(face, mod(dir, 8));
  const on = v.flatMap((x, i) => (x ? [i] : []));
  return on.length === 1 ? on[0] : null;
};
