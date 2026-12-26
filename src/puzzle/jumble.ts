import { type Mat3, mat3Mul, mat3Transpose } from './vec';

/**
 * How jumbled a shape-shifting puzzle is.
 *
 * Counting the pieces that stick out says little: one half turn left part way puts half the puzzle out
 * of line, yet the puzzle is still two solid halves. What matters is how small the pieces it has been
 * broken into are. Two pieces belong to the same "chunk" when one rotation would put both of them back
 * into places of the unjumbled shape, i.e. when their rotations from home differ by a symmetry of that
 * shape. A solved or cube-shaped puzzle is one chunk; a well jumbled one has no large chunk.
 */
export class ChunkMeter {
  private readonly keys = new Map<string, number>();
  private readonly seen = new WeakMap<Mat3, number>();

  /** `group`: the rotations of the unjumbled shape. */
  constructor(private readonly group: readonly Mat3[]) {}

  /**
   * The chunk label of a rotation from home: equal labels = same frame. Remembered per matrix object,
   * so pass the interned matrices of an orientation table where there is one.
   */
  label(m: Mat3): number {
    const hit = this.seen.get(m);
    if (hit !== undefined) return hit;
    const inv = mat3Transpose(m);
    let best = '';
    for (const g of this.group) {
      const q = mat3Mul(g, inv);
      let k = '';
      // The first six entries fix a rotation. Adding 0 turns -0 into 0.
      for (let i = 0; i < 6; i++) k += `${Math.round(q[i] * 1e4) + 0},`;
      if (!best || k < best) best = k;
    }
    let id = this.keys.get(best);
    if (id === undefined) this.keys.set(best, (id = this.keys.size));
    this.seen.set(m, id);
    return id;
  }
}

/** Sizes of the chunks, largest first, from each piece's label. */
export function chunkSizes(labels: Iterable<number>): number[] {
  const n = new Map<number, number>();
  for (const l of labels) n.set(l, (n.get(l) ?? 0) + 1);
  return [...n.values()].sort((a, b) => b - a);
}

/** Share of the pieces (0 to 1) in the largest chunk: 1 = one solid shape. */
export function largestChunk(labels: readonly number[]): number {
  return chunkSizes(labels)[0] / labels.length;
}

/** Sum of squared chunk shares: 1 = one solid shape, towards 0 = every piece in a frame of its own. */
export function intactness(labels: readonly number[]): number {
  let s = 0;
  for (const c of chunkSizes(labels)) s += (c / labels.length) ** 2;
  return s;
}

/** What the jumbling walk needs to know about a puzzle. `A` names an axis, `M` is a playable move. */
export interface JumbleRules<S, M, A> {
  clone(state: S): S;
  apply(state: S, move: M): void;
  /** The axes that can turn now. */
  free(state: S): readonly A[];
  /** Moves to choose from on an axis that can turn: usually its stops in a random direction. */
  moves(state: S, axis: A, rng: () => number): readonly M[];
  /** The chunk label of every piece that counts (see ChunkMeter). */
  labels(state: S): readonly number[];
  /** Where chunks say nothing (everything turns by 90°): another measure of how whole the puzzle is, 1 = unjumbled. */
  score?(state: S): number;
  /** True when turning one right after the other is really one turn (same axis; default ===). */
  sameAxis?(a: A, b: A): boolean;
}

export interface JumbleOptions<S = unknown> {
  /** Most moves to play. */
  readonly moves: number;
  /** A move must leave at least this many axes able to turn, so the walk never locks itself up. */
  readonly minFree: number;
  /** Moves weighed against each other at each step. */
  readonly choices?: number;
  /** How readily a worse move is taken; 0 always takes the best of the choices. */
  readonly heat?: number;
  /** Independent walks; the best one is played. */
  readonly walks?: number;
  /** Where possible the walk is at least this long, so it mixes by jumbling and does not only change shape. */
  readonly minMoves?: number;
  /** Past that, a walk gives up after this many steps without a new best. */
  readonly patience?: number;
  /** Added to `intactness` when moves and walks are compared: what else a good end needs, 0 when it has it. */
  readonly penalty?: (state: S) => number;
  /**
   * Good enough: past `minMoves`, stop at the first state this accepts (`score` is its `intactness`) instead of
   * looking for the most broken up one. Without it, a puzzle nearly always ends in the same one or two shapes.
   */
  readonly accept?: (state: S, score: number) => boolean;
}

export interface JumbleResult<S, M> {
  readonly moves: M[];
  readonly state: S;
  /** `intactness` (or the rules' own score) at the end. */
  readonly score: number;
}

/**
 * The jumbling stage of a scramble: a walk of legal turns that breaks the puzzle into ever smaller
 * chunks. A plain random walk does not: it turns whole halves back and forth, or locks up. Here every
 * step weighs a few random legal moves and prefers those that leave smaller chunks, taking a worse one
 * now and then to get out of dead ends. The walk is cut off where, past `minMoves`, the puzzle was most broken up.
 */
export function jumbleWalk<S, M, A>(start: S, rules: JumbleRules<S, M, A>, rng: () => number, options: JumbleOptions<S>, lastAxis?: A): JumbleResult<S, M> {
  const { choices = 5, heat = 0.02, walks = 1, minMoves = 12, patience = 12, accept, penalty } = options;
  const same = rules.sameAxis ?? ((a: A, b: A) => a === b);
  const extra = (s: S) => penalty?.(s) ?? 0;
  const measure = (s: S) => rules.score?.(s) ?? intactness(rules.labels(s));
  const startScore = measure(start);
  let best: JumbleResult<S, M> = { moves: [], state: start, score: startScore };
  // Any walk of the wanted length beats any shorter one.
  const short = (moves: number) => (moves < Math.min(minMoves, options.moves) ? 1 : 0);
  let bestValue = startScore + extra(start) + short(0);
  const startFree = rules.free(start);
  // Rules may remember things per state object, so never hand them the one the caller goes on to change.
  const origin = rules.clone(start);
  for (let w = 0; w < walks; w++) {
    let state = origin;
    let free = startFree;
    let walkBest = Infinity;
    let stale = 0;
    let last = lastAxis;
    const played: M[] = [];
    for (let step = 0; step < options.moves && (step < minMoves || stale < patience); step++) {
      const axes = free.filter((a) => last === undefined || !same(a, last));
      let pick: { move: M; axis: A; state: S; free: readonly A[]; rank: number; score: number; total: number } | null = null;
      let seen = 0;
      for (let tries = 0; axes.length && seen < choices && tries < choices * 4; tries++) {
        const axis = axes[Math.floor(rng() * axes.length)];
        const moves = rules.moves(state, axis, rng);
        if (!moves.length) continue;
        const move = moves[Math.floor(rng() * moves.length)];
        const next = rules.clone(state);
        rules.apply(next, move);
        const nextFree = rules.free(next);
        if (nextFree.length < options.minFree) continue;
        seen++;
        const score = measure(next);
        // Gumbel noise makes this a softmin choice at temperature `heat`.
        const total = score + extra(next);
        const rank = total + heat * Math.log(-Math.log(1 - rng() * 0.999999));
        if (!pick || rank < pick.rank) pick = { move, axis, state: next, free: nextFree, rank, score, total };
      }
      if (!pick) break;
      ({ state, free } = pick);
      last = pick.axis;
      played.push(pick.move);
      const value = pick.total + short(played.length);
      stale = value < walkBest ? 0 : stale + 1;
      walkBest = Math.min(walkBest, value);
      if (value < bestValue) {
        best = { moves: played.slice(), state, score: pick.score };
        bestValue = value;
      }
      if (played.length >= minMoves && accept?.(state, pick.score)) return { moves: played, state, score: pick.score };
    }
  }
  return best;
}

/** A turn picked at a stop, with the direction it was found in (which some notations need). */
export interface StopTurn<T> {
  readonly turn: T;
  readonly dir: 1 | -1;
}

interface StopState<T> {
  clone(): StopState<T>;
  apply(turn: T, check?: boolean): unknown;
  stops(axis: number, dir: 1 | -1): readonly { readonly turn: T; readonly angle: number }[];
  matrix(piece: number): Mat3;
}

/** Rules for the engines with numbered axes and `stops(axis, dir)`; stops past half a turn are left out. */
export function stopRules<T, S extends StopState<T>>(
  group: readonly Mat3[],
  pieces: readonly number[],
  free: (state: S) => Iterable<number>,
  /** Leaves out turns that must not be played. */
  playable: (state: S, turn: T, dir: 1 | -1) => boolean = () => true,
): JumbleRules<S, StopTurn<T>, number> {
  const meter = new ChunkMeter(group);
  // Finding stops is the slow part, and a step often asks about the same axis and direction again.
  const known = new WeakMap<S, Map<number, StopTurn<T>[]>>();
  return {
    clone: (s) => s.clone() as S,
    apply: (s, m) => void s.apply(m.turn, false),
    free: (s) => [...free(s)],
    moves: (s, axis, rng) => {
      const dir = rng() < 0.5 ? 1 : -1;
      let memo = known.get(s);
      if (!memo) known.set(s, (memo = new Map()));
      const key = 2 * axis + (dir > 0 ? 1 : 0);
      let out = memo.get(key);
      if (!out) {
        out = s.stops(axis, dir).flatMap((x) => (x.angle <= Math.PI + 1e-6 && playable(s, x.turn, dir) ? [{ turn: x.turn, dir }] : []));
        memo.set(key, out);
      }
      return out;
    },
    labels: (s) => pieces.map((i) => meter.label(s.matrix(i))),
  };
}
