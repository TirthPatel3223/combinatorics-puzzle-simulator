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
];

export interface ScrambleOptions {
  readonly flushTurns: number;
  readonly algorithms: number;
  readonly shapeTurns: number;
}

export const DEFAULT_SCRAMBLE: ScrambleOptions = { flushTurns: 24, algorithms: 8, shapeTurns: 14 };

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

/** Fewest turns the scramble leaves possible, so it never locks the puzzle up. */
export const MIN_FREE = 6;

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

  // Stage 2.
  const library = ALGORITHMS.map((a) => parsed(a.moves));
  for (let k = 0; k < options.algorithms; k++) {
    // Every algorithm once, then at random.
    const alg = k < library.length ? library[k] : pick(library);
    const oriented = orientAlgorithm(alg, pick(CUBE_ROTATIONS), random() < 0.5);
    for (const n of oriented) {
      const r = resolveTurn(state, n);
      // Legal from every flush state; a failure means the library is wrong.
      if (!r.ok) throw new Error(`scramble algorithm: ${r.reason}`);
      play(r.turn);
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
