/**
 * Scrambling for the VeryPuzzle Clover Octahedron Fragmentation.
 *
 *   1. Algorithms (algorithms.ts), each leaving the octahedron and coming back to it with pieces in other places.
 *      Every vertex gets one that flips its petals, slivers and kites across and one that does the same to its saddles and leaves,
 *      in random order. Then come far ones, which carry kites, slivers and leaves to other vertices, and small
 *      cycles of tips, edge tips, lenses and kites until few solved neighbours are left together.
 *   2. The jumbling walk shared by every jumbling puzzle (puzzle/jumble.ts), which ends out of shape on
 *      every side, with as many horns turned as can be.
 *
 * Every turn is a real, legal turn from the state it is played in, and is listed by name.
 */

import { type StopTurn, jumbleWalk, stopRules } from '../puzzle/jumble';
import { type Mat3, type Vec3, dot, length, mat3Vec, normalize, sub } from '../puzzle/vec';
import { ALGORITHMS, type Algorithm, type AlgorithmRole, SYMMETRIES, algorithmTurns } from './algorithms';
import { FACE_NORMAL, OCTA_ROTATIONS, VERTICES } from './geometry';
import { formatMove, nameTurn } from './notation';
import { PIECES, SHAPES, faceOfNormal } from './pieces';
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
  ...ALGORITHMS.filter((a) => /^(Lens cycle|Far kite cycle|Petal flip)$/.test(a.name)).map((a) => [a.name, a.text] as const),
];

const byRole = (role: AlgorithmRole) => ALGORITHMS.filter((a) => a.role === role);
/** Each vertex gets one algorithm for its petals and one for its leaves; then come this many far ones... */
export const FAR_COUNT = 5;
/** ...and small ones until the octahedron is this well mixed: pieces that can move but are in place, and solved neighbours still together... */
export const MIXED = { placed: 0.08, joined: 0.2 } as const;
/** ...but no fewer and no more than this. */
export const MIX_COUNT = [2, 6] as const;
/** Sides each algorithm is tried from, to play it where it mixes best. */
const TRIES = 6;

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

/** Pieces of different kinds that sit side by side when solved: each piece with the nearest ones of another kind. */
export const BONDS: readonly (readonly [number, number])[] = PIECES.flatMap((p, i) => {
  const cos = PIECES.map((q) => (q.shape === p.shape ? -1 : dot(normalize(p.center), normalize(q.center))));
  const most = Math.max(...cos);
  return cos.flatMap((c, j) => (c > most - 1e-6 ? [[i, j] as const] : []));
});

const HORNS = PIECES.flatMap((p, i) => (SHAPES[p.shape].name === 'horn' ? [i] : []));
/** The pieces that can change places. The centres never move and a horn only ever turns with its own disc. */
export const MOVABLE: readonly number[] = PIECES.flatMap((p, i) => (/^(centre|horn)$/.test(SHAPES[p.shape].name) ? [] : [i]));

const isPlaced = (state: CloverOctState, i: number) => length(sub(state.center(i), PIECES[i].center)) < 1e-3;

/** Share of the pieces that can change places which are in their own. */
export const placedShare = (state: CloverOctState): number => MOVABLE.filter((i) => isPlaced(state, i)).length / MOVABLE.length;

/** How many of the 24 horns are turned from their solved position. */
export const turnedHorns = (state: CloverOctState): number => HORNS.filter((i) => !isPlaced(state, i)).length;

/** How mixed an octahedron-shaped puzzle is: shares of MOVABLE pieces in their own place, of stickers on their own face, and of BONDS still together. */
export function mixing(state: CloverOctState): { placed: number; home: number; joined: number } {
  let home = 0;
  let all = 0;
  PIECES.forEach((p, i) => {
    const m = state.matrix(i);
    SHAPES[p.shape].faces.forEach((f, k) => {
      all++;
      if (faceOfNormal(mat3Vec(m, FACE_NORMAL[f])) === p.colors[k]) home++;
    });
  });
  const together = ([a, b]: readonly [number, number]) => length(sub(mat3Vec(state.deltaMatrix(a), PIECES[b].center), state.center(b))) < 1e-3;
  return { placed: placedShare(state), home: home / all, joined: BONDS.filter(together).length / BONDS.length };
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

  /** Play an algorithm where it mixes best out of a few random sides of the puzzle, moving vertex R to `vertex` if given. */
  const algorithm = (list: readonly Algorithm[], vertex?: Vec3) => {
    const a = pickFrom(list, rng);
    const sides = vertex ? SYMMETRIES.filter((g) => dot(mat3Vec(g, [1, 0, 0]), vertex) > 0.5) : SYMMETRIES;
    let best: { list: Turn[]; value: number } | null = null;
    for (let n = 0; n < TRIES || !best; n++) {
      const option = algorithmTurns(model, a, pickFrom(sides, rng), rng() < 0.5);
      if (turns.length && option[0].axis === last()) continue;
      const after = state.clone();
      for (const t of option) after.apply(t, false);
      const { placed, joined } = mixing(after);
      const value = placed + joined;
      if (!best || value < best.value) best = { list: option, value };
    }
    for (const turn of best.list) play({ turn, dir: turn.angle > 0 ? 1 : -1 });
  };
  const wellMixed = () => {
    const { placed, joined } = mixing(state);
    return placed <= MIXED.placed && joined <= MIXED.joined;
  };
  shuffle(
    VERTICES.flatMap((v) => [() => algorithm(byRole('petals'), v), () => algorithm(byRole('leaves'), v)]),
    rng,
  ).forEach((step) => step());
  for (let n = 0; n < FAR_COUNT; n++) algorithm(byRole('far'));
  for (let n = 0; n < MIX_COUNT[1] && (n < MIX_COUNT[0] || !wellMixed()); n++) algorithm(byRole('mix'));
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
