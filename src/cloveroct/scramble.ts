/**
 * Scrambling for the VeryPuzzle Clover Octahedron Fragmentation.
 *
 *   1. Algorithms (algorithms.ts), each leaving the octahedron and coming back to it with pieces in other places.
 *      Every vertex gets one that flips its petals, slivers and kites across and one that does the same to its saddles and leaves,
 *      in random order. Those carry whole groups along, so more follow, each played where it parts the most
 *      solved neighbours that are still together, until few pairs of any kind are left (PAIRS).
 *   2. The jumbling walk shared by every jumbling puzzle (puzzle/jumble.ts), which ends out of shape on
 *      every side, with as many horns turned as can be.
 *
 * Every turn is a real, legal turn from the state it is played in, and is listed by name.
 */

import { type StopTurn, jumbleWalk, stopRules } from '../puzzle/jumble';
import { type Mat3, type Vec3, dot, length, mat3Vec, normalize, sub } from '../puzzle/vec';
import { ALGORITHMS, type Algorithm, type AlgorithmRole, SYMMETRIES, algorithmTurns } from './algorithms';
import { AXES, FACE_NORMAL, OCTA_ROTATIONS, VERTICES } from './geometry';
import { formatMove, nameTurn } from './notation';
import { PIECES, type PieceKind, SHAPES, faceOfNormal } from './pieces';
import { seededRng } from './rng';
import { CloverOctModel, CloverOctState, type Turn } from './state';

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
  /** Number of turns before the jumbling walk: at this point the puzzle is a mixed octahedron. */
  readonly mixed: number;
}

export interface PortableScramble {
  readonly turns: PortableTurn[];
  readonly text: string;
  readonly mixed: number;
}

/** Shown as examples in the panel. */
export const EXAMPLES: ReadonlyArray<readonly [label: string, text: string]> = [
  ['One jumble', 'UF+'],
  ...ALGORITHMS.filter((a) => /^(Lens cycle|Far kite cycle|Leaf split)$/.test(a.name)).map((a) => [a.name, a.text] as const),
];

const byRole = (role: AlgorithmRole) => ALGORITHMS.filter((a) => a.role === role);
/** Most algorithms played to part neighbours, after one for the petals and one for the leaves of each vertex. */
export const MIX_LIMIT = 60;
/** They go on until at most this share of the pieces that can change places is in place. */
export const MIX_PLACED = 0.06;

/** Most turns of the jumbling walk at the end of a scramble, and the least. */
export const JUMBLE_MOVES = 160;
export const JUMBLE_MIN = 60;
/** The walk ends at the first shape past that which is this broken up (`intactness`)... */
export const JUMBLE_INTACT = 0.12;
/** ...has at least this share of the stickers on every one of its 8 sides on pieces out of shape... */
export const JUMBLE_SIDE = 0.5;
/**
 * ...and this many of the 24 horns turned. A horn cannot leave its disc, so turning is all it can do, and only two
 * of the four round a vertex can be turned at a time (tools/cloveroct/horns.gen.ts): this is the most there is.
 */
export const JUMBLE_HORNS = 12;
/** At most this share of the pieces that can change places may have wandered back home. */
export const JUMBLE_PLACED = 0.02;
/** Walks tried before the best so far has to do. */
const JUMBLE_WALKS = 16;
const JUMBLE_HEAT = 0.02;
/** The jumbling walk never leaves fewer than this many of the 24 discs free. */
export const MIN_FREE = 4;
const JUMBLE_RULES = stopRules<Turn, CloverOctState>(
  OCTA_ROTATIONS,
  PIECES.map((_, i) => i),
  (s) => s.freeAxes(),
);

export { seededRng };

const kindOf = (i: number): PieceKind => SHAPES[PIECES[i].shape].name;
const neighbours = (a: PieceKind, b: PieceKind) => {
  const all = PIECES.flatMap((p, i) =>
    kindOf(i) === a ? PIECES.flatMap((q, j) => (kindOf(j) === b ? [{ i, j, cos: dot(normalize(p.center), normalize(q.center)) }] : [])) : [],
  );
  const most = Math.max(...all.map((x) => x.cos));
  return all.filter((x) => x.cos > most - 1e-6);
};

/**
 * Pieces side by side when solved, kind by kind, and the most of them (0 to 1) that the algorithms may leave together. Kept
 * apart by kind because an average hides a kind that never splits, as leaves and lenses once did.
 */
export const PAIRS = (
  [
    ['leaf bar', 'leaf tip', 0.25],
    ['lens bar', 'lens tip', 0.1],
    ['kite', 'sliver', 0.4],
    ['petal', 'sliver', 0.4],
    ['petal', 'kite', 0.4],
    ['saddle', 'leaf bar', 0.6],
    ['tip', 'edge tip', 0.2],
  ] as const
).map(([a, b, most]) => ({ name: `${a} and ${b}`, most, list: neighbours(a, b) }));

/** Turned by the same rotation: the same matrix of the orientation table. */
const together = (state: CloverOctState, i: number, j: number) => state.deltaMatrix(i) === state.deltaMatrix(j);

/** Share of the pairs of each kind that are still together. */
export const joinedShares = (state: CloverOctState): Record<string, number> =>
  Object.fromEntries(PAIRS.map((p) => [p.name, p.list.filter(({ i, j }) => together(state, i, j)).length / p.list.length]));

const HORNS = PIECES.flatMap((p, i) => (SHAPES[p.shape].name === 'horn' ? [i] : []));
/** The pieces that can change places. The centres never move and a horn only ever turns with its own disc. */
export const MOVABLE: readonly number[] = PIECES.flatMap((p, i) => (/^(centre|horn)$/.test(SHAPES[p.shape].name) ? [] : [i]));

const isPlaced = (state: CloverOctState, i: number) => length(sub(state.center(i), PIECES[i].center)) < 1e-3;

/** Share of the pieces that can change places which are in their own. */
export const placedShare = (state: CloverOctState): number => MOVABLE.filter((i) => isPlaced(state, i)).length / MOVABLE.length;

/** How many of the 24 horns are turned from their solved position. */
export const turnedHorns = (state: CloverOctState): number => HORNS.filter((i) => !isPlaced(state, i)).length;

/** How mixed an octahedron-shaped puzzle is: shares of MOVABLE pieces in their own place, and of stickers on their own face. */
export function mixing(state: CloverOctState): { placed: number; home: number } {
  let home = 0;
  let all = 0;
  PIECES.forEach((p, i) => {
    const m = state.matrix(i);
    SHAPES[p.shape].faces.forEach((f, k) => {
      all++;
      if (faceOfNormal(mat3Vec(m, FACE_NORMAL[f])) === p.colors[k]) home++;
    });
  });
  return { placed: placedShare(state), home: home / all };
}

/** The least jumbled side of the puzzle: the share of its stickers that are on pieces out of shape. 0 = a whole face. */
export function calmestSide(state: CloverOctState): number {
  const out = FACE_NORMAL.map(() => 0);
  const all = FACE_NORMAL.map(() => 0);
  PIECES.forEach((p, i) => {
    const m = state.matrix(i);
    for (const f of SHAPES[p.shape].faces) {
      const side = faceOfNormal(mat3Vec(m, FACE_NORMAL[f]));
      all[side]++;
      if (state.isOut(i)) out[side]++;
    }
  });
  return Math.min(...out.map((n, f) => (all[f] ? n / all[f] : 1)));
}

function pickFrom<T>(list: readonly T[], rng: () => number): T {
  return list[Math.floor(rng() * list.length)];
}

function shuffle<T>(list: T[], rng: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

interface Mix {
  readonly algorithm: Algorithm;
  readonly symmetry: Mat3;
  readonly inverse: boolean;
  readonly first: number;
  readonly turns: number;
  /** Per kind in PAIRS, the places (as numbers in its list) whose two pieces it parts. */
  readonly parts: readonly (readonly number[])[];
  /** Where it takes the pieces it moves, from place to place. */
  readonly takes: ReadonlyMap<number, number>;
}

/** The place where a piece is, as the number of the piece that is there when solved. */
const placeOf = (kind: PieceKind, at: Vec3): number => PIECES.findIndex((p, i) => kindOf(i) === kind && length(sub(p.center, at)) < 1e-3);
/** The number in a PAIRS list of the pair at two places, or -1. */
const pairAt = (k: number, a: number, b: number): number => PAIRS[k].list.findIndex((q) => q.i === a && q.j === b);

const mixes = new WeakMap<CloverOctModel, readonly Mix[]>();

/** Every way to play every `mix` algorithm, with what it parts. */
function allMixes(model: CloverOctModel): readonly Mix[] {
  let known = mixes.get(model);
  if (known) return known;
  // Where each symmetry takes each place, and each pair.
  const to = SYMMETRIES.map((g) => PIECES.map((p, i) => placeOf(kindOf(i), mat3Vec(g, p.center))));
  const moved = to.map((at) => PAIRS.map(({ list }, k) => list.map(({ i, j }) => pairAt(k, at[i], at[j]))));
  known = byRole('mix').flatMap((algorithm) =>
    [false, true].flatMap((inverse) => {
      const s = CloverOctState.solved(model);
      const list = algorithmTurns(model, algorithm, SYMMETRIES[0], inverse);
      for (const t of list) s.apply(t, false);
      const parts = PAIRS.map((p) => p.list.flatMap(({ i, j }, n) => (together(s, i, j) ? [] : [n])));
      const takes = MOVABLE.flatMap((i) => (isPlaced(s, i) ? [] : [[i, placeOf(kindOf(i), s.center(i))] as const]));
      return SYMMETRIES.map((symmetry, g) => ({
        algorithm,
        symmetry,
        inverse,
        first: AXES.findIndex((a) => dot(a, mat3Vec(symmetry, AXES[list[0].axis])) > 1 - 1e-6),
        turns: list.length,
        parts: parts.map((q, k) => q.map((n) => moved[g][k][n])),
        takes: new Map(takes.map(([a, b]) => [to[g][a], to[g][b]])),
      }));
    }),
  );
  mixes.set(model, known);
  return known;
}

/** What a share of the pieces taken from home counts, next to a share of a kind of pair parted: above MIX_PLACED, and below. */
const HOME_WEIGHT = [4, 1] as const;

/** One of the ways that do the most for their length: part pairs of the `wanted` kinds, and take pieces out of their own places. */
function bestMix(model: CloverOctModel, state: CloverOctState, wanted: readonly boolean[], last: number, rng: () => number): Mix {
  const at = PIECES.map((_, i) => placeOf(kindOf(i), state.center(i)));
  const owner = new Map(MOVABLE.map((i) => [at[i], i]));
  // The places whose pair is still together, by kind.
  const whole = PAIRS.map(({ list }, k) => new Set(wanted[k] ? list.flatMap(({ i, j }) => (together(state, i, j) ? [pairAt(k, at[i], at[j])] : [])) : []));
  const home = HOME_WEIGHT[placedShare(state) > MIX_PLACED ? 0 : 1] / MOVABLE.length;
  const worth = (m: Mix) => {
    let gain = 0;
    m.parts.forEach((places, k) => (gain += places.filter((n) => whole[k].has(n)).length / PAIRS[k].list.length));
    for (const [from, dest] of m.takes) {
      const piece = owner.get(from);
      if (piece === from) gain += home;
      else if (piece === dest) gain -= home;
    }
    return gain / m.turns;
  };
  const options = allMixes(model).filter((m) => m.first !== last).map((m) => ({ m, value: worth(m) }));
  const most = Math.max(...options.map((x) => x.value));
  return pickFrom(options.filter((x) => x.value >= most - 0.1 * Math.abs(most)), rng).m;
}

/** What the end of the walk is missing besides small chunks: turned horns, calm sides, and pieces away from home. */
const walkPenalty = (s: CloverOctState): number =>
  (0.3 * (JUMBLE_HORNS - turnedHorns(s))) / JUMBLE_HORNS + 0.3 * Math.max(0, JUMBLE_SIDE - calmestSide(s)) + 0.3 * placedShare(s);

export function scramble(model: CloverOctModel, rng: () => number = Math.random): Scramble {
  const state = CloverOctState.solved(model);
  const turns: NamedTurn[] = [];
  const play = ({ turn, dir }: StopTurn<Turn>) => {
    const name = formatMove(nameTurn(state, turn, dir));
    state.apply(turn, false);
    turns.push({ ...turn, name });
  };
  const last = () => turns[turns.length - 1].axis;

  const algorithm = (list: readonly Turn[]) => {
    for (const turn of list) play({ turn, dir: turn.angle > 0 ? 1 : -1 });
  };
  shuffle(
    VERTICES.flatMap((v) => (['petals', 'leaves'] as const).map((role) => ({ v, role }))),
    rng,
  ).forEach(({ v, role }) => {
    const sides = SYMMETRIES.filter((g) => dot(mat3Vec(g, [1, 0, 0]), v) > 0.5);
    let list: Turn[];
    do list = algorithmTurns(model, pickFrom(byRole(role), rng), pickFrom(sides, rng), rng() < 0.5);
    while (turns.length && list[0].axis === last());
    algorithm(list);
  });
  for (let n = 0; n < MIX_LIMIT; n++) {
    const shares = joinedShares(state);
    const wanted = PAIRS.map((p) => shares[p.name] > p.most);
    if (!wanted.includes(true) && placedShare(state) <= MIX_PLACED) break;
    const next = bestMix(model, state, wanted, last(), rng);
    algorithm(algorithmTurns(model, next.algorithm, next.symmetry, next.inverse));
  }
  const mixed = turns.length;

  const options = {
    moves: JUMBLE_MOVES,
    minMoves: JUMBLE_MIN,
    minFree: MIN_FREE,
    walks: JUMBLE_WALKS,
    patience: JUMBLE_MOVES,
    heat: JUMBLE_HEAT,
    penalty: walkPenalty,
    accept: (s: CloverOctState, score: number) => score <= JUMBLE_INTACT && turnedHorns(s) >= JUMBLE_HORNS && calmestSide(s) >= JUMBLE_SIDE && placedShare(s) <= JUMBLE_PLACED,
  };
  jumbleWalk(state, JUMBLE_RULES, rng, options, last()).moves.forEach(play);
  return { turns, text: turns.map((t) => t.name).join(' '), mixed };
}

export function scramblePortable(seed: number, model = new CloverOctModel()): PortableScramble {
  const s = scramble(model, seededRng(seed));
  return {
    turns: s.turns.map((t) => ({ axis: t.axis, angle: t.angle, rot: model.table.get(t.rotId), name: t.name })),
    text: s.text,
    mixed: s.mixed,
  };
}

export function hydrateScramble(model: CloverOctModel, p: PortableScramble): Scramble {
  return {
    turns: p.turns.map((t) => ({ axis: t.axis, angle: t.angle, rotId: model.table.intern(t.rot), name: t.name })),
    text: p.text,
    mixed: p.mixed,
  };
}
