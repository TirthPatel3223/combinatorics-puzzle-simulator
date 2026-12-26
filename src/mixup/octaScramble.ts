import { chunkSizes, ChunkMeter } from '../puzzle/jumble';
import { type Mat3 } from '../puzzle/vec';
import { CUBE_ROTATIONS } from '../curvy/pieces';
import { type PieceDef } from './pieces';
import { type MixupMove } from './notation';
import { type MixupState } from './state';

/** Neighbouring pieces of the solved puzzle by kind of pair, e.g. "center+edge". */
export interface OctaPairs {
  readonly kinds: readonly string[];
  readonly pairs: readonly (readonly [number, number, number])[];
}

const cache = new WeakMap<readonly PieceDef[], OctaPairs>();
/** Pairs of pieces that touch along a cut in the solved puzzle, one convex part standing for each piece. */
export function octaPairs(pieces: readonly PieceDef[]): OctaPairs {
  let out = cache.get(pieces);
  if (out) return out;
  const kinds: string[] = [];
  const seen = new Map<string, readonly [number, number, number]>();
  const first = new Map<number, number>();
  const unit = pieces.map((p, i) => {
    if (p.group === undefined) return i;
    if (!first.has(p.group)) first.set(p.group, i);
    return first.get(p.group)!;
  });
  for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) {
    if (unit[i] === unit[j]) continue;
    // Two corners in common on the outside: they share a visible seam.
    let common = 0;
    for (const f of pieces[i].poly.vertices) if (onOuter(pieces[i], f) && inside(pieces[j], f)) common++;
    for (const f of pieces[j].poly.vertices) if (onOuter(pieces[j], f) && inside(pieces[i], f) && !pieces[i].poly.vertices.some((v) => Math.hypot(v[0] - f[0], v[1] - f[1], v[2] - f[2]) < 1e-5)) common++;
    if (common < 2) continue;
    const key = `${unit[i]},${unit[j]}`;
    if (seen.has(key)) continue;
    const kind = [pieces[i].kind, pieces[j].kind].sort().join('+');
    if (!kinds.includes(kind)) kinds.push(kind);
    seen.set(key, [unit[i], unit[j], kinds.indexOf(kind)]);
  }
  cache.set(pieces, (out = { kinds, pairs: [...seen.values()] }));
  return out;
}
const inside = (p: PieceDef, v: readonly number[]) => p.poly.faces.every((f) => f.plane.n[0] * v[0] + f.plane.n[1] * v[1] + f.plane.n[2] * v[2] <= f.plane.d + 1e-6);
const onOuter = (p: PieceDef, v: readonly number[]) => p.stickers.some((s) => Math.abs(s.normal[0] * v[0] + s.normal[1] * v[1] + s.normal[2] * v[2] - s.planeOffset) < 1e-6);

/** Rotations that leave the solid as it is: 24 for the regular octahedron, the 8 about the tall axis for the flat ones. */
export function octaGroup(state: MixupState): readonly Mat3[] {
  return state.spec.octa!.solid === 'trajber' ? CUBE_ROTATIONS : CUBE_ROTATIONS.filter((m) => Math.abs(m[4]) > 0.5);
}

export interface OctaMix {
  /** Share of the solved neighbours of each kind still side by side. */
  readonly together: Readonly<Record<string, number>>;
  /** Share of the pieces in the largest part that still has the solid's shape. */
  readonly chunk: number;
  /** Share of the centres that stand in an edge's place. */
  readonly crossed: number;
}

const meters = new Map<string, ChunkMeter>();
/** Which part of the puzzle each piece moves with: equal labels keep the solid's shape between them. */
export function octaLabels(state: MixupState): readonly number[] {
  const flat = state.spec.octa!.solid === 'trajber' ? 'r' : 'f';
  let meter = meters.get(flat);
  if (!meter) meters.set(flat, (meter = new ChunkMeter(octaGroup(state))));
  return octaUnits(state.pieces).map((i) => meter.label(state.getPieceMatrix(i)));
}

const units = new WeakMap<readonly PieceDef[], readonly number[]>();
/** One convex part standing for each rigid piece. */
export function octaUnits(pieces: readonly PieceDef[]): readonly number[] {
  let u = units.get(pieces);
  if (!u) units.set(pieces, (u = pieces.flatMap((p, i) => (p.group === undefined || pieces.findIndex((q) => q.group === p.group) === i ? [i] : []))));
  return u;
}
/** Solved neighbours still side by side: the average share over the kinds of pair, so that no kind is left behind. */
function togetherness(state: MixupState): number {
  const { kinds, pairs } = octaPairs(state.pieces);
  const all = kinds.map(() => 0);
  const same = kinds.map(() => 0);
  for (const [a, b, k] of pairs) {
    all[k]++;
    if (state.getOrientationIndex(a) === state.getOrientationIndex(b)) same[k]++;
  }
  return same.reduce((s, n, k) => s + (n / all[k]) ** 2 + n / all[k], 0);
}

/**
 * Pulls apart the neighbours that plain turns keep together. A strip only leaves the one beside it when a middle layer
 * has carried their seam onto the cut of another layer, which random turns seldom do. So every step weighs a few legal
 * turns, each with the best turn that could follow it, and prefers what leaves fewer neighbours side by side.
 */
export function separate(state: MixupState, rng: () => number, maxMoves: number, last?: string): MixupMove[] {
  const played: MixupMove[] = [];
  const options = (s: MixupState, not: string | undefined, count: number) => {
    const out: { move: MixupMove; next: MixupState; cost: number }[] = [];
    for (let tries = 0; out.length < count && tries < count * 3; tries++) {
      const sl = s.slices[Math.floor(rng() * s.slices.length)];
      if (sl.id === not) continue;
      const half = sl.stepOrder / 2;
      const steps = (1 + Math.floor(rng() * half)) * (rng() < 0.5 ? 1 : -1);
      const move = { slice: sl.id, steps: steps === -half ? half : steps };
      if (!s.checkTurn(move.slice, move.steps).ok) continue;
      const next = s.clone();
      next.turn(move.slice, move.steps);
      out.push({ move, next, cost: togetherness(next) });
    }
    return out;
  };
  let now = togetherness(state);
  while (now > 0.02 && played.length < maxMoves) {
    let best: { moves: MixupMove[]; cost: number; rank: number } | null = null;
    for (const a of options(state, last, 5)) {
      const follow = options(a.next, a.move.slice, 5).map((b) => ({ moves: [a.move, b.move], cost: b.cost }));
      for (const c of [{ moves: [a.move], cost: a.cost }, ...follow]) {
        const rank = c.cost + 0.015 * Math.log(-Math.log(1 - rng() * 0.999999));
        if (!best || rank < best.rank) best = { ...c, rank };
      }
    }
    if (!best) break;
    for (const m of best.moves) state.turn(m.slice, m.steps);
    played.push(...best.moves);
    last = best.moves[best.moves.length - 1].slice;
    now = best.cost;
  }
  return played;
}

export function octaMix(state: MixupState): OctaMix {
  const { kinds, pairs } = octaPairs(state.pieces);
  const all = kinds.map(() => 0);
  const same = kinds.map(() => 0);
  for (const [a, b, k] of pairs) {
    all[k]++;
    if (state.getOrientationIndex(a) === state.getOrientationIndex(b)) same[k]++;
  }
  const labels = octaLabels(state);
  const chunk = chunkSizes(labels)[0] / labels.length;
  let off = 0;
  let n = 0;
  for (const i of octaUnits(state.pieces)) {
    if (state.pieces[i].kind !== 'center') continue;
    n++;
    const c = state.worldCentroid(i);
    if (!c.some((x) => Math.abs(x) > 0.95 * Math.hypot(...c))) off++;
  }
  return { together: Object.fromEntries(kinds.map((k, i) => [k, same[i] / all[i]])), chunk, crossed: off / n };
}
