/**
 * How far a cuboid is from its solved outline.
 *
 * The usual measure of a jumble (src/puzzle/jumble.ts) asks which pieces share one rotation. Everything here turns by 90°, so that
 * says nothing about the outline. What shows is which boxes stick out where: the outline is a set of boxes, and so is the solved one
 * in any of its positions. The boxes that every position of the solved outline has are its core and do not count.
 */
import { discFace } from './circles';
import { type Box6, CUBE_GROUP, boxesFaceAdjacent, rotateBox } from './geometry';
import { type CuboidModel, boxKey } from './model';
import type { CuboidState } from './state';

export interface Outline {
  /** Share of the boxes outside the core that some position of the solved outline has too: 1 = in shape. */
  readonly whole: number;
  /** Pairs of these boxes that touch, compared with the solved puzzle: 1 = they still form whole layers. */
  readonly touching: number;
  /** Boxes outside the core. */
  readonly boxes: number;
}

interface ShapeData {
  /** One set of box keys per position of the solved outline, all different. */
  readonly positions: readonly ReadonlySet<string>[];
  readonly core: ReadonlySet<string>;
  readonly touching: number;
}

const known = new WeakMap<CuboidModel, ShapeData>();

function countTouching(boxes: readonly Box6[]): number {
  let n = 0;
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (boxesFaceAdjacent(boxes[i], boxes[j])) n++;
  return n;
}

function shapeOf(model: CuboidModel): ShapeData {
  let data = known.get(model);
  if (data) return data;
  const home = [...new Map(model.pieces.map((p) => [boxKey(p.homeBox), p.homeBox])).values()];
  const q = model.quarterAllowed;
  const unique = new Map<string, ReadonlySet<string>>();
  for (let g = 0; g < 24; g++) {
    // Puzzles whose sides only turn 180° never lie down.
    if (!q.X && !q.Z && CUBE_GROUP.mats[g][1][1] === 0) continue;
    const set = new Set(home.map((b) => boxKey(rotateBox(g, b))));
    unique.set([...set].sort().join(), set);
  }
  const positions = [...unique.values()];
  const core = new Set([...positions[0]].filter((k) => positions.every((s) => s.has(k))));
  data = { positions, core, touching: countTouching(home.filter((b) => !core.has(boxKey(b)))) };
  known.set(model, data);
  return data;
}

/** True for puzzles whose outline is a cube or never changes. */
export const keepsShape = (model: CuboidModel): boolean => shapeOf(model).positions.length === 1;

export function outline(state: CuboidState): Outline {
  const { positions, core, touching } = shapeOf(state.model);
  const out = new Map<string, Box6>();
  for (const b of state.boxes) {
    const k = boxKey(b);
    if (!core.has(k)) out.set(k, b);
  }
  if (out.size === 0) return { whole: 1, touching: 1, boxes: 0 };
  let best = 0;
  for (const p of positions) {
    let n = 0;
    for (const k of out.keys()) if (p.has(k)) n++;
    best = Math.max(best, n);
  }
  return { whole: best / out.size, touching: touching ? countTouching([...out.values()]) / touching : 0, boxes: out.size };
}

/** One number to walk downhill on: 1 = in shape. */
export function intactOutline(state: CuboidState): number {
  const o = outline(state);
  return 0.6 * o.whole + 0.4 * Math.min(1, o.touching);
}

/**
 * How much the circle pieces keep together, for the puzzles whose outline never changes: 1 = all in one circle, 1/6 = as many on every
 * face. Solved, with two circles, it is 1/2.
 */
export function circlesTogether(state: CuboidState): number {
  const n = new Map<string, number>();
  let all = 0;
  for (let i = 0; i < state.boxes.length; i++) {
    const f = discFace(state, i);
    if (!f) continue;
    all++;
    n.set(f, (n.get(f) ?? 0) + 1);
  }
  let s = 0;
  for (const v of n.values()) s += (v / all) ** 2;
  return s;
}
