import { type Mat3, type Vec3, dot, mat3Vec, normalize } from '../puzzle/vec';
import { CUBE_ROTATIONS, type TwinsModel } from './pieces';
import { AXIS, CORNERS, EDGES, TURNS, type TurnName, isEdge } from './geometry';
import { type AppliedTurn, type Notated, fullAngle, parseTurns, resolveAlgorithm, resolveTurn, turnFor } from './notation';
import { TwinsState } from './state';

/**
 * Scrambling. Random turns alone cannot scramble this puzzle properly: a random stop quickly locks
 * it up. Like the Curvy Copter Plus, it is scrambled in three stages, every turn played and listed:
 *
 *  1. flush turns: random edge half turns and corner third turns;
 *  2. algorithms that leave a cube behind but move pieces in ways stage 1 cannot, each in a random
 *     orientation (24 rotations, plain or mirrored), with flush turns between them;
 *  3. shape shifting: middle turns and random stops, keeping several turns free.
 */

/**
 * Cube-keeping sequences, found by exhaustive search of short conjugates on this model: each moves
 * pieces in a way no run of plain half and third turns does.
 */
export const ALGORITHMS: ReadonlyArray<{ readonly name: string; readonly moves: string }> = [
  { name: 'petal swap', moves: "UF+71 UBR UL UBR' UF-71" },
  { name: 'corner and petal', moves: "UF+71 UBR' FR UBR UF-71" },
  { name: 'double jumble', moves: 'UF+71 UL+109 UF UL-109 UF-71' },
  { name: 'back jumble', moves: 'UF+71 BL+71 UL BL-71 UF-71' },
];

/**
 * The triangle-splitting algorithm (from the Curvy Copter Plus, where it is the only way to part the
 * small triangles from the petals beside them). Played from a flush cube it keeps the cube and
 * separates two triangles from both petals of their slots (checked on this model). The other
 * algorithms never part a triangle from its inner petal, so it is repeated many times, in all
 * orientations, to scatter the 24 triangles.
 */
export const TRIANGLE_SPLIT =
  'UR+71 DL+71 BR-71 BR-39 BR-71 DF-71 DF-39 DF-71 UR-71 DL-71 DR+71 DR+39 DR+71 DL+71 UR+71 DF+71 DF+39 DF+71 DL-71 BR+71 BR+39 BR+71 UR-71';

/**
 * The unusual turns that change the shape. No short cube-keeping sequence uses the twins cut, so the
 * scramble plays these while shape shifting.
 */
export const SHAPE_MANEUVERS: ReadonlyArray<{ readonly name: string; readonly moves: string }> = [
  // Edge turned until the split middle pieces lie on a skewb cut, then that half turns.
  { name: 'twins cut', moves: 'UF+55 UBL' },
  { name: 'twins cut, far side', moves: 'UF+125 UBR' },
  // A skewb turn left half way; an edge on that cut still turns.
  { name: 'middle turn', moves: 'UFR+60 UL UFR-60' },
  { name: 'middle turn, left', moves: 'UFR+60 UB' },
  // Leaves a corner-shaped hole: a triangle and a petal swap places and the cube shape changes.
  { name: 'shape shift', moves: 'UF- UR+ UF+ UR- UF- UR+ UF+ UR- FR- UF+ FR+ UF- FR- UF+ FR+ UF-' },
];

export interface ScrambleOptions {
  readonly flushTurns: number;
  readonly algorithms: number;
  /** Rounds of the triangle-splitting algorithm, shuffled in with the other algorithms. */
  readonly splitRounds: number;
  readonly shapeTurns: number;
}

export const DEFAULT_SCRAMBLE: ScrambleOptions = { flushTurns: 24, algorithms: 8, splitRounds: 14, shapeTurns: 14 };

export interface Scramble {
  readonly turns: readonly AppliedTurn[];
  readonly text: string;
}

/** The turn name whose axis a rotation or reflection carries `turn` onto. */
function mapTurn(g: Mat3, mirror: boolean, turn: TurnName): TurnName {
  const a = AXIS[turn];
  const m: Vec3 = mirror ? [-a[0], a[1], a[2]] : a;
  const b = mat3Vec(g, m);
  return TURNS.find((t) => dot(AXIS[t], normalize(b)) > 1 - 1e-6)!;
}

/** An algorithm in another orientation: rotated, and optionally mirrored (which reverses every turn). */
export function orientAlgorithm(turns: readonly Notated[], g: Mat3, mirror: boolean): Notated[] {
  return turns.map((n) => ({ turn: mapTurn(g, mirror, n.turn), dir: mirror ? (-n.dir as 1 | -1) : n.dir, to: n.to }));
}

const RAD = Math.PI / 180;
/** Orientations of the triangle split compared per round (the best of these is played). */
const SPLIT_TRIES = 24;

/** Fewest turns the scramble leaves possible, so it never locks the puzzle up. */
export const MIN_FREE = 6;

/**
 * Triangles still sitting with a petal of their own slot as they were built (same orientation as its
 * outer or inner petal), so no turn has ever come between them. Pieces of one slot share a home.
 */
export function unsplitTriangles(model: TwinsModel, state: TwinsState): number {
  const slotOf = (id: number) => model.pieces[id].home.join(',');
  const petals = new Map<string, number[]>();
  for (const p of model.pieces) {
    if (p.kind !== 'outer' && p.kind !== 'inner') continue;
    const k = slotOf(p.id);
    petals.set(k, [...(petals.get(k) ?? []), state.orient[p.id]]);
  }
  let n = 0;
  for (const p of model.pieces) {
    if (p.kind === 'triangle' && petals.get(slotOf(p.id))?.includes(state.orient[p.id])) n++;
  }
  return n;
}

function parsed(moves: string): Notated[] {
  const p = parseTurns(moves);
  if (!p.ok) throw new Error(p.error);
  return p.turns;
}

export function generateScramble(
  model: TwinsModel,
  random: () => number,
  options: ScrambleOptions = DEFAULT_SCRAMBLE,
): Scramble {
  const state = TwinsState.solved(model);
  const out: AppliedTurn[] = [];
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
  const play = (t: AppliedTurn) => {
    state.apply(t);
    out.push(t);
  };
  const sameAxis = (a: TurnName, b: TurnName) => Math.abs(dot(AXIS[a], AXIS[b])) > 1 - 1e-6;
  const lastTurn = () => out[out.length - 1]?.turn;

  // Stage 1 and the spacers: edges and corners alternate often enough to mix both.
  const flush = (count: number) => {
    for (let i = 0; i < count; i++) {
      let turn: TurnName;
      do turn = random() < 0.5 ? pick(EDGES) : pick(CORNERS);
      while (lastTurn() && sameAxis(turn, lastTurn()!));
      play(turnFor(turn, random() < 0.5 ? 1 : -1, fullAngle(turn)));
    }
  };
  flush(options.flushTurns);

  // Stage 2: every algorithm once, then random ones, with the triangle splits shuffled in.
  const library = ALGORITHMS.map((a) => parsed(a.moves));
  const split = parsed(TRIANGLE_SPLIT);
  const plan: Notated[][] = [
    ...Array.from({ length: options.algorithms }, (_, k) => (k < library.length ? library[k] : pick(library))),
    ...Array.from({ length: options.splitRounds }, () => split),
  ];
  for (let i = plan.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [plan[i], plan[j]] = [plan[j], plan[i]];
  }
  // The split's turns with their exact angles, worked out once on the solved cube. From any flush
  // cube the same angles are legal (the stops are the same), so trying an orientation only needs a
  // blocked-or-not check per turn, which is far cheaper than resolving every stop again.
  const splitFixed = (() => {
    const r = resolveAlgorithm(TwinsState.solved(model), split);
    if (!r.ok) throw new Error(`triangle split: ${r.error}`);
    return r.turns.map((t) => ({ turn: t.turn, dir: (t.angle < 0 ? 1 : -1) as 1 | -1, degrees: Math.abs(t.angle) / RAD }));
  })();
  const splitVariant = (g: Mat3, mirror: boolean): AppliedTurn[] =>
    splitFixed.map((t) => {
      const turn = mapTurn(g, mirror, t.turn);
      return turnFor(turn, mirror ? (-t.dir as 1 | -1) : t.dir, t.degrees);
    });
  const tryTurns = (turns: readonly AppliedTurn[]): TwinsState | null => {
    const st = state.clone();
    try {
      for (const t of turns) st.apply(t); // throws on a blocked turn
    } catch {
      return null;
    }
    return st;
  };

  for (const alg of plan) {
    const start = Math.floor(random() * 48);
    if (alg === split) {
      // Of the orientations that work, take the one that parts the most triangles.
      let best: AppliedTurn[] | null = null;
      let bestScore = Infinity;
      for (let k = 0; k < SPLIT_TRIES; k++) {
        const o = (start + k * 2) % 48;
        const turns = splitVariant(CUBE_ROTATIONS[o % 24], o >= 24);
        const after = tryTurns(turns);
        if (!after) continue;
        const score = unsplitTriangles(model, after);
        if (score < bestScore) {
          bestScore = score;
          best = turns;
        }
      }
      if (!best) throw new Error('triangle split: no orientation is legal');
      for (const t of best) play(t);
    } else {
      // A random orientation, or the next legal one.
      let played = false;
      for (let k = 0; k < 48 && !played; k++) {
        const o = (start + k) % 48;
        const r = resolveAlgorithm(state, orientAlgorithm(alg, CUBE_ROTATIONS[o % 24], o >= 24));
        if (!r.ok) continue;
        for (const t of r.turns) play(t);
        played = true;
      }
      if (!played) throw new Error('scramble algorithm: no orientation is legal');
    }
    flush(2 + Math.floor(random() * 2));
  }

  // Stage 3: first the unusual turns, each in the first orientation (from a random one) that is legal.
  for (const maneuver of SHAPE_MANEUVERS) {
    const turns = parsed(maneuver.moves);
    const start = Math.floor(random() * 48);
    for (let k = 0; k < 48; k++) {
      const o = (start + k) % 48;
      const r = resolveAlgorithm(state, orientAlgorithm(turns, CUBE_ROTATIONS[o % 24], o >= 24));
      if (!r.ok) continue;
      const after = state.clone();
      for (const t of r.turns) after.apply(t);
      if (after.freeTurns().length < MIN_FREE) continue;
      for (const t of r.turns) play(t);
      break;
    }
  }

  // Then random stops. A turn is only taken if enough other turns stay free afterwards.
  let done = 0;
  for (let attempt = 0; attempt < options.shapeTurns * 8 && done < options.shapeTurns; attempt++) {
    const free = state.freeTurns().filter((t) => !lastTurn() || !sameAxis(t, lastTurn()!));
    if (!free.length) break;
    const corners = free.filter((t) => !isEdge(t));
    const turn = corners.length && random() < 0.3 ? pick(corners) : pick(free);
    const dir: 1 | -1 = random() < 0.5 ? 1 : -1;
    const stops = state.stops(turn, dir).filter((s) => Math.abs(s.angle) <= Math.PI + 1e-6);
    if (!stops.length) continue;
    // Prefer stopping part way: that is what changes the shape.
    const partial = stops.filter((s) => {
      const d = Math.round((Math.abs(s.angle) * 180) / Math.PI);
      return d !== 180 && d !== 120;
    });
    const stop = partial.length && random() < 0.8 ? pick(partial) : pick(stops);
    const r = resolveTurn(state, { turn, dir, to: (Math.abs(stop.angle) * 180) / Math.PI });
    if (!r.ok) continue;
    const next = state.clone();
    next.apply(r.turn);
    if (next.freeTurns().length < MIN_FREE) continue;
    play(r.turn);
    done++;
  }
  return { turns: out, text: out.map((t) => t.label).join(' ') };
}
