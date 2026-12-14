import { type Mat3, type Vec3, dot, mat3Transpose, mat3Vec, normalize } from '../puzzle/vec';
import { CUBE_ROTATIONS, type ExtremeModel } from './pieces';
import { AXIS, CORNERS, EDGES, TURNS, type TurnName, insideBounds, isEdge, pointOnArc } from './geometry';
import { type AppliedTurn, type Notated, fullAngle, parseTurns, resolveAlgorithm, resolveTurn, turnFor } from './notation';
import { ExtremeState } from './state';

/**
 * Scrambling. Random turns alone cannot scramble this puzzle properly: a random stop quickly locks
 * it up. Like the Curvy Copter Plus, it is scrambled in three stages, every turn played and listed:
 *
 *  1. flush turns: random edge half turns and corner third turns;
 *  2. algorithms that leave a cube behind but move pieces in ways stage 1 cannot (jumbling), each in
 *     a random orientation (24 rotations, plain or mirrored), with flush turns between them;
 *  3. shape shifting: the twin-cut and middle-turn manoeuvres, repeated in the orientations that part
 *     the most twin pieces, then random stops, keeping several turns free. No flush turn and no
 *     cube-keeping sequence found parts a twin pair (searched: conjugates and commutators up to six
 *     moves, breadth-first to depth 4, a beam search to depth 12; none found, which does not prove
 *     none exists), so twins are only parted in this stage.
 *
 * No scramble algorithm is published for this puzzle: the jumble algorithms were found by searching
 * this model's own turns, so they are generated, not the maker's.
 */

/**
 * Cube-keeping sequences, found by exhaustive search of short conjugates and commutators on this
 * model: each moves pieces in a way no run of plain half and third turns does.
 */
export const ALGORITHMS: ReadonlyArray<{ readonly name: string; readonly moves: string }> = [
  { name: 'jumble swap', moves: "UF+71 UBR UL UBR' UF-71" },
  { name: 'corner jumble', moves: "UF+71 UBR' FR UBR UF-71" },
  { name: 'double jumble', moves: 'UF+71 UL+109 UF UL-109 UF-71' },
  { name: 'back jumble', moves: 'UF+71 BL+71 UL BL-71 UF-71' },
  // Commutators and conjugates from tools/skewby-extreme/search.gen.ts (A B A' B' and A B C B' C' A').
  { name: 'edge commutator', moves: 'UF UR UF UR' },
  { name: 'twin-cut commutator', moves: 'UF+55 UB BR UB BR UF-55' },
  { name: 'twin-cut conjugate', moves: 'UF+55 DF UF-55' },
];

/**
 * The unusual turns that change the shape. No short cube-keeping sequence uses the twin cut, so the
 * scramble plays these while shape shifting.
 */
export const SHAPE_MANEUVERS: ReadonlyArray<{ readonly name: string; readonly moves: string }> = [
  // Edge turned until the split middle pieces lie on a skewb cut, then that half turns.
  { name: 'twin cut', moves: 'UF+55 UBL' },
  { name: 'twin cut, far side', moves: 'UF+125 UBR' },
  // A skewb turn left half way; an edge on that cut still turns.
  { name: 'middle turn', moves: 'UFR+60 UL UFR-60' },
  { name: 'middle turn, left', moves: 'UFR+60 UB' },
];

export interface ScrambleOptions {
  readonly flushTurns: number;
  readonly algorithms: number;
  /** Rounds of the twin-cut and middle-turn manoeuvres in stage 3. */
  readonly maneuverRounds: number;
  readonly shapeTurns: number;
}

export const DEFAULT_SCRAMBLE: ScrambleOptions = { flushTurns: 24, algorithms: 8, maneuverRounds: 14, shapeTurns: 14 };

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

/** Legal orientations of a manoeuvre compared per play (the best of these is played). */
const MANEUVER_TRIES = 16;

/** Fewest turns the scramble leaves possible, so it never locks the puzzle up. */
export const MIN_FREE = 6;

/** The two halves of each edge's middle piece (48 pieces, 24 pairs), found by mirroring across the twin cut. */
const pairCache = new WeakMap<ExtremeModel, ReadonlyArray<readonly [number, number]>>();
export function twinPairs(model: ExtremeModel): ReadonlyArray<readonly [number, number]> {
  let pairs = pairCache.get(model);
  if (pairs) return pairs;
  const homes = model.pieces.map((p) => mat3Transpose(p.home));
  const out: Array<readonly [number, number]> = [];
  model.pieces.forEach((p, i) => {
    if (p.kind !== 'twinR') return;
    const region = model.shapes[p.shape].region;
    // An interior direction of the piece: mean of the region's own corner points and arc midpoints.
    let sum: Vec3 = [0, 0, 0];
    for (const a of region.arcs) {
      const m = pointOnArc(a, 0.5);
      sum = [sum[0] + m[0], sum[1] + m[1], sum[2] + m[2]];
    }
    // Mirror across the twin plane (x = 0 in the piece's own frame) and find who owns that direction.
    const d = normalize([-sum[0], sum[1], sum[2]]);
    const world = mat3Vec(p.home, d);
    model.pieces.forEach((q, j) => {
      if (q.kind === 'twinL' && insideBounds(model.shapes[q.shape].region.bounds, mat3Vec(homes[j], world))) out.push([i, j]);
    });
  });
  pairs = out;
  pairCache.set(model, pairs);
  return pairs;
}

/** Twin pairs still sitting together as they were built (both halves turned alike). */
export function unpartedTwins(model: ExtremeModel, state: ExtremeState): number {
  return twinPairs(model).filter(([i, j]) => state.orient[i] === state.orient[j]).length;
}

function parsed(moves: string): Notated[] {
  const p = parseTurns(moves);
  if (!p.ok) throw new Error(p.error);
  return p.turns;
}

export function generateScramble(
  model: ExtremeModel,
  random: () => number,
  options: ScrambleOptions = DEFAULT_SCRAMBLE,
): Scramble {
  const state = ExtremeState.solved(model);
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

  // Stage 2: every jumble algorithm once, then random ones, each in a random legal orientation.
  const library = ALGORITHMS.map((a) => parsed(a.moves));
  for (let n = 0; n < options.algorithms; n++) {
    const alg = n < library.length ? library[n] : pick(library);
    const start = Math.floor(random() * 48);
    let played = false;
    for (let k = 0; k < 48 && !played; k++) {
      const o = (start + k) % 48;
      const r = resolveAlgorithm(state, orientAlgorithm(alg, CUBE_ROTATIONS[o % 24], o >= 24));
      if (!r.ok) continue;
      for (const t of r.turns) play(t);
      played = true;
    }
    if (!played) throw new Error('scramble algorithm: no orientation is legal');
    flush(2 + Math.floor(random() * 2));
  }

  // Stage 3: the unusual turns, several rounds. Each is played in the legal orientation (among a
  // handful tried from a random start) that leaves the fewest twin pairs together.
  for (let round = 0; round < options.maneuverRounds; round++) {
    for (const maneuver of SHAPE_MANEUVERS) {
      const turns = parsed(maneuver.moves);
      const start = Math.floor(random() * 48);
      let best: AppliedTurn[] | null = null;
      let bestScore = Infinity;
      let tried = 0;
      for (let k = 0; k < 48 && tried < MANEUVER_TRIES; k++) {
        const o = (start + k) % 48;
        const r = resolveAlgorithm(state, orientAlgorithm(turns, CUBE_ROTATIONS[o % 24], o >= 24));
        if (!r.ok) continue;
        const after = state.clone();
        for (const t of r.turns) after.apply(t);
        if (after.freeTurns().length < MIN_FREE) continue;
        tried++;
        const score = unpartedTwins(model, after);
        if (score < bestScore) {
          bestScore = score;
          best = r.turns;
        }
      }
      if (best) for (const t of best) play(t);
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
