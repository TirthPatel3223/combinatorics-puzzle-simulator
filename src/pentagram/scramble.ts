/**
 * Scrambling for the MF8 & Vergo Pentagram, the way owners do it by hand:
 *
 *   1. Random 120° turns. They keep the dodecahedron and can never block.
 *   2. Jumbling algorithms (algorithms.ts), each from a random side, forwards or backwards, with two 120°
 *      turns after each. They leave the shape and come back to it with pieces scattered.
 *   3. The jumbling walk shared by every jumbling puzzle (puzzle/jumble.ts), which breaks the shape up and
 *      leaves it that way.
 *
 * Every turn is a real, legal turn from the state it is played in, and is listed by name.
 */

import { type StopTurn, intactness, jumbleWalk, stopRules } from '../puzzle/jumble';
import { type Mat3, dot, length, mat3Vec, normalize, sub } from '../puzzle/vec';
import { ALGORITHMS, SYMMETRIES, algorithmTurns } from './algorithms';
import { AXIS_COUNT, DODECA_ROTATIONS, FACE_NORMAL, NEIGHBOURS } from './geometry';
import { formatMove, nameTurn } from './notation';
import { PIECES, SHAPES, faceOfNormal } from './pieces';
import { PentagramModel, PentagramState, type Turn, type TurnDir, thirdTurn } from './state';

export interface NamedTurn extends Turn {
  readonly name: string;
}

export interface PortableTurn {
  readonly axis: number;
  readonly angle: number;
  readonly rot: Mat3;
  readonly name: string;
}

export interface Scramble {
  readonly turns: NamedTurn[];
  readonly text: string;
  /** Number of turns before the jumbling walk: at this point the puzzle is a mixed dodecahedron. */
  readonly mixed: number;
}

export interface PortableScramble {
  readonly turns: PortableTurn[];
  readonly text: string;
  readonly mixed: number;
}

/** Shown as examples in the panel. */
export const EXAMPLES: ReadonlyArray<readonly [label: string, text: string]> = [
  ['One jumble', 'A+'],
  ['Commutator', "A B A' B'"],
  ...ALGORITHMS.filter((a) => a.name === 'Small cycle').map((a) => ['Jumbling algorithm', a.text] as const),
];

/** 120° turns that open the scramble, and those after each algorithm. */
export const OPEN_MOVES = 40;
export const LINK_MOVES = 2;
/** Jumbling algorithms played; each is used once before any comes back. */
export const ALGORITHM_COUNT = 16;
/** Most turns of the jumbling walk at the end of a scramble, and the least. */
export const JUMBLE_MOVES = 90;
export const JUMBLE_MIN = 40;
/** The walk ends at the first shape past that which is this broken up (`intactness`)... */
export const JUMBLE_INTACT = 0.22;
/** ...and has at least this share of the stickers on every one of its 12 sides on pieces out of shape. */
export const JUMBLE_SIDE = 0.5;
/** Walks tried before the best so far has to do. */
const JUMBLE_WALKS = 16;
const JUMBLE_HEAT = 0.03;
/** The jumbling walk never leaves fewer than this many of the 20 corners free. */
export const MIN_FREE = 3;
const JUMBLE_RULES = stopRules<Turn, PentagramState>(
  DODECA_ROTATIONS,
  PIECES.map((_, i) => i),
  (s) => s.freeAxes(),
);

export function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    // mulberry32
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pieces that sit side by side when solved, for every pair of kinds separately ("corner+triangle" ...): each
 * piece with the nearest ones of the other kind.
 */
export const BONDS: ReadonlyMap<string, readonly (readonly [number, number])[]> = (() => {
  const out = new Map<string, [number, number][]>();
  const kinds = [...new Set(PIECES.map((p) => p.shape))];
  const at = PIECES.map((p) => normalize(p.center));
  for (const a of kinds) {
    for (const b of kinds) {
      if (b <= a) continue;
      const pairs = PIECES.flatMap((p, i): [number, number][] => {
        if (p.shape !== a) return [];
        const cos = PIECES.map((q, j) => (q.shape === b ? dot(at[i], at[j]) : -1));
        const most = Math.max(...cos);
        return cos.flatMap((c, j): [number, number][] => (c > most - 1e-6 ? [[i, j]] : []));
      });
      out.set(`${SHAPES[a].name}+${SHAPES[b].name}`, pairs);
    }
  }
  return out;
})();

/** How mixed a dodecahedron-shaped puzzle is: shares of pieces in their own place, of stickers on their own face, and of BONDS still together, by kind. */
export function mixing(state: PentagramState): { placed: number; home: number; joined: Record<string, number> } {
  let placed = 0;
  let home = 0;
  let all = 0;
  PIECES.forEach((p, i) => {
    if (length(sub(state.center(i), p.center)) < 1e-3) placed++;
    const m = state.matrix(i);
    SHAPES[p.shape].stickers.forEach(({ face: f }, k) => {
      all++;
      if (faceOfNormal(mat3Vec(m, FACE_NORMAL[f])) === p.colors[k]) home++;
    });
  });
  const together = ([a, b]: readonly [number, number]) => length(sub(mat3Vec(state.deltaMatrix(a), PIECES[b].center), state.center(b))) < 1e-3;
  const joined = Object.fromEntries([...BONDS].map(([k, pairs]) => [k, pairs.filter(together).length / pairs.length]));
  return { placed: placed / PIECES.length, home: home / all, joined };
}

/** The least jumbled side of the puzzle: the share of its stickers that are on pieces out of shape. 0 = a whole face. */
export function calmestSide(state: PentagramState): number {
  const out = FACE_NORMAL.map(() => 0);
  const all = FACE_NORMAL.map(() => 0);
  PIECES.forEach((p, i) => {
    const m = state.matrix(i);
    for (const { face: f } of SHAPES[p.shape].stickers) {
      const side = faceOfNormal(mat3Vec(m, FACE_NORMAL[f]));
      all[side]++;
      if (state.isOut(i)) out[side]++;
    }
  });
  return Math.min(...out.map((n, f) => (all[f] ? n / all[f] : 1)));
}

/** `count` random 120° turns, none of which cancels or joins up with an earlier one (`last`: the corner turned before them). */
export function randomThirds(model: PentagramModel, count: number, rng: () => number, last?: number): StopTurn<Turn>[] {
  const out: StopTurn<Turn>[] = [];
  // Corners turned since the last turn that touched them: turning one of those again would be one turn.
  let spent = new Set<number>(last === undefined ? [] : [last]);
  while (out.length < count) {
    const axis = Math.floor(rng() * AXIS_COUNT);
    if (spent.has(axis)) continue;
    const dir: TurnDir = rng() < 0.5 ? 1 : -1;
    out.push({ turn: thirdTurn(model, axis, dir), dir });
    spent = new Set([...spent].filter((k) => !NEIGHBOURS[axis].includes(k)).concat(axis));
  }
  return out;
}

/**
 * The jumbling walk that ends a scramble. Of up to JUMBLE_WALKS walks, the first to reach a shape that is
 * broken up well enough on every side is played, up to that shape; if none does, the one that came closest.
 */
function jumbleEnd(start: PentagramState, rng: () => number, last: number): StopTurn<Turn>[] {
  const options = { moves: JUMBLE_MOVES, minMoves: JUMBLE_MOVES, minFree: MIN_FREE, heat: JUMBLE_HEAT };
  let best: { moves: StopTurn<Turn>[]; miss: number } = { moves: [], miss: Infinity };
  for (let w = 0; w < JUMBLE_WALKS; w++) {
    const { moves } = jumbleWalk(start, JUMBLE_RULES, rng, options, last);
    const s = start.clone();
    for (const [n, m] of moves.entries()) {
      s.apply(m.turn, false);
      if (n + 1 < Math.min(JUMBLE_MIN, moves.length)) continue;
      const miss = Math.max(0, intactness(JUMBLE_RULES.labels(s)) - JUMBLE_INTACT) + Math.max(0, JUMBLE_SIDE - calmestSide(s));
      if (miss < best.miss) best = { moves: moves.slice(0, n + 1), miss };
      if (!miss) return best.moves;
    }
  }
  return best.moves;
}

export function scramble(model: PentagramModel, rng: () => number = Math.random): Scramble {
  const state = PentagramState.solved(model);
  const turns: NamedTurn[] = [];
  const play = ({ turn, dir }: StopTurn<Turn>) => {
    const name = formatMove(nameTurn(state, turn, dir));
    state.apply(turn, false);
    turns.push({ ...turn, name });
  };
  const last = () => turns[turns.length - 1].axis;

  randomThirds(model, OPEN_MOVES, rng).forEach(play);

  let bag: number[] = [];
  for (let n = 0; n < ALGORITHM_COUNT; n++) {
    if (!bag.length) bag = ALGORITHMS.map((_, k) => k);
    const [k] = bag.splice(Math.floor(rng() * bag.length), 1);
    const inverse = rng() < 0.5;
    let list: Turn[];
    do list = algorithmTurns(model, ALGORITHMS[k], SYMMETRIES[Math.floor(rng() * SYMMETRIES.length)], inverse);
    while (list[0].axis === last());
    for (const turn of list) play({ turn, dir: turn.angle > 0 ? 1 : -1 });
    randomThirds(model, LINK_MOVES, rng, last()).forEach(play);
  }
  const mixed = turns.length;

  jumbleEnd(state, rng, last()).forEach(play);
  return { turns, text: turns.map((t) => t.name).join(' '), mixed };
}

export function scramblePortable(seed: number, model = new PentagramModel()): PortableScramble {
  const s = scramble(model, seededRng(seed));
  return {
    turns: s.turns.map((t) => ({ axis: t.axis, angle: t.angle, rot: model.table.get(t.rotId), name: t.name })),
    text: s.text,
    mixed: s.mixed,
  };
}

export function hydrateScramble(model: PentagramModel, p: PortableScramble): Scramble {
  return {
    turns: p.turns.map((t) => ({ axis: t.axis, angle: t.angle, rotId: model.table.intern(t.rot), name: t.name })),
    text: p.text,
    mixed: p.mixed,
  };
}
