import { type Vec3, dot } from '../puzzle/vec';
import { AXIS_ORDER, type AxisFaceId, SCRAMBLE_LENGTH } from './config';
import { AXIS_NORMALS } from './geometry';
import { type AppliedTurn, formatTurns, invertTurn, parseTurns, resolveTurn } from './notation';
import { InsanityState } from './state';

/**
 * Quuador's 11-move edge-swap parity algorithm from TwistyPuzzles forum:
 * swaps a pair of long edges and two short-edge/corner groups while returning to cubic shape.
 */
export const QUUADOR_EDGE_SWAP = "U'R RU U'R R'D F'U UF F'D D'F F'U Uc Dc";

/**
 * LinerPZ's 16-move 2-corner orientation twist (solved-cube start, rotates only the 2 polar corners):
 * `[F' U B' U' F U B U2] x 2` expressed unambiguously in Quuador target notation in (L, U, R).
 */
export const LINERPZ_CORNER_TWIST = "L'U UR R'U U'L LU UR RU Uc L'U UR R'U U'L LU UR RU Uc";

function mul32(seed: number): () => number {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Scramble {
  /** The cube-shape mixing algorithms first, then the shape-shifting turns. */
  readonly turns: AppliedTurn[];
  /** How many of `turns` belong to the mixing algorithms; after them the puzzle is still a cube. */
  readonly mixed: number;
  readonly text: string;
  readonly state: InsanityState;
}

/** Absolute turn angles that occur in the algorithms below (A and B are the two basic cut alignments). */
const A = Math.acos(1 / 8); // 82.82°
const B = Math.acos(-3 / 4); // 138.59°
const ANGLES: Record<string, number> = {
  A,
  B,
  C: 2 * Math.PI - B, // 221.41°
  D: 2 * Math.PI - A, // 277.18°
  E: 2 * Math.PI - (B - A), // 304.23°
};

/**
 * The cube-shape algorithms of the usual solving method (swap corners, 3-cycle edges, 3-cycle points,
 * flip 2 edges, rotate corners), as taught by zergosaur ("Insanity Cube Tutorial", youtube 5SmhBytAuCg).
 * Each starts and ends as a cube. The sequences were found with this engine; their turn counts match
 * that tutorial's demos except "flip 2 edges", where a shorter one exists (12 turns instead of 16).
 * Token: axis, stop number, optional prime, then the angle letter from `ANGLES`.
 */
export const SCRAMBLE_ALGORITHMS = {
  swapCorners: "B3'C L2'B B2'B F2'C L1'B F1'B L1'A",
  edgeCycle: "U2'B L2'C U3'C L3'D F2'C L1'B F1'B L1'A",
  pointCycle: "F3'C D2'B F2'B L4'D F1'B D2'C F2'C L1'A",
  flipEdges: "F1A U1B F1B U2C F3D R2'C B2'C L1'B F1'B L3'C B1'B R2'B",
  rotateCorners: "F2B D2B F2B L1A F3E D2C F1B D2C F1'B D1'A F3'E L1'A F2'B D4'D F2'B D3'C",
} as const;

export function algorithmTurns(alg: string): AppliedTurn[] {
  return alg.split(' ').map((token) => {
    const m = /^([LUFBDR])([1-4])('?)([A-E])$/.exec(token);
    if (!m) throw new Error(`Bad algorithm token "${token}"`);
    const dir: 1 | -1 = m[3] ? -1 : 1;
    return { axis: m[1] as AxisFaceId, dir, stopIndex: Number(m[2]), angle: -dir * ANGLES[m[4]] };
  });
}

/** Where each of the puzzle's 6 symmetries (a 3-fold corner turn and a half turn) sends each axis. */
const SYMMETRIES: ReadonlyArray<Readonly<Record<AxisFaceId, AxisFaceId>>> = (() => {
  const r3 = (v: Vec3): Vec3 => [-v[2], -v[0], v[1]];
  const f1 = (v: Vec3): Vec3 => [v[2], -v[1], v[0]];
  const maps = [(v: Vec3) => v, r3, (v: Vec3) => r3(r3(v))];
  return [...maps, ...maps.map((m) => (v: Vec3) => f1(m(v)))].map((map) => {
    const image = (ax: AxisFaceId): AxisFaceId => {
      const n = map(AXIS_NORMALS[ax]);
      return AXIS_ORDER.find((other) => dot(AXIS_NORMALS[other], n) > 0.999)!;
    };
    return Object.fromEntries(AXIS_ORDER.map((ax) => [ax, image(ax)])) as Record<AxisFaceId, AxisFaceId>;
  });
})();

/** Extra algorithms on top of one of each kind. */
const EXTRA_ALGORITHMS = 3;

/**
 * Scramble in two parts, like a solver run backwards:
 *  1. every cube-shape algorithm once, plus a few more, in random order, each seen from a random one
 *     of the puzzle's symmetric positions and run forwards or backwards. This mixes the pieces.
 *  2. `jumbles` random legal turns that pull the cube out of shape.
 */
export function generateScramble(jumbles = SCRAMBLE_LENGTH, seed = (Math.random() * 0xffffffff) >>> 0): Scramble {
  const rand = mul32(seed);
  const pick = (n: number): number => Math.floor(rand() * n);
  const state = InsanityState.solved();
  const turns: AppliedTurn[] = [];

  const kinds = Object.values(SCRAMBLE_ALGORITHMS);
  const chosen: string[] = [...kinds];
  for (let i = 0; i < EXTRA_ALGORITHMS; i++) chosen.push(kinds[pick(kinds.length)]);
  for (let i = chosen.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
  }
  for (const alg of chosen) {
    const sym = SYMMETRIES[pick(SYMMETRIES.length)];
    let run = algorithmTurns(alg).map((t) => ({ ...t, axis: sym[t.axis] }));
    if (rand() < 0.5) run = run.reverse().map(invertTurn);
    for (const t of run) {
      state.apply(t, false);
      turns.push(t);
    }
  }
  const mixed = turns.length;

  let prevAxis: AxisFaceId | null = turns[mixed - 1].axis;
  // A few extra turns are allowed if the jumbling happens to land back in cube shape.
  for (let step = 0; step < jumbles || (step < jumbles + 6 && state.isCubic()); step++) {
    const free = state.freeAxes();
    const candidates: Array<{ turn: AppliedTurn; weight: number }> = [];

    for (const ax of free) {
      if (ax === prevAxis && free.length > 1) continue;
      for (const dir of [1, -1] as const) {
        const stops = state.stops(ax, dir);
        for (const s of stops) {
          // Slightly favor stops that unlock another axis or mix deeper, keeping turns varied
          const weight = 1 + s.unlocks.length * 2 + (s.index <= 2 ? 1 : 0);
          candidates.push({
            turn: { axis: ax, dir, angle: s.angle, stopIndex: s.index },
            weight,
          });
        }
      }
    }

    if (candidates.length === 0) break;

    let total = 0;
    for (const c of candidates) total += c.weight;
    let r = rand() * total;
    let next = candidates[candidates.length - 1].turn;
    for (const c of candidates) {
      r -= c.weight;
      if (r <= 0) {
        next = c.turn;
        break;
      }
    }

    state.apply(next, false);
    turns.push(next);
    prevAxis = next.axis;
  }

  return { turns, mixed, text: formatTurns(turns), state };
}

/** Convenience helper to execute a notation string from solved (or given state). */
export function runAlgorithm(alg: string, start = InsanityState.solved()): { state: InsanityState; turns: AppliedTurn[] } {
  const parsed = parseTurns(alg);
  if (!parsed.ok) throw new Error(parsed.error);
  const st = start.clone();
  const turns: AppliedTurn[] = [];
  for (const n of parsed.turns) {
    const r = resolveTurn(st, n);
    if (!r.ok) {
      const done = formatTurns(turns);
      throw new Error(
        `Blocked at step ${turns.length} (${n.axis}): ${r.reason} (free: ${st.freeAxes().join(',') || 'none'}; done: ${done})`,
      );
    }
    st.apply(r.turn, false);
    turns.push(r.turn);
  }
  return { state: st, turns };
}
