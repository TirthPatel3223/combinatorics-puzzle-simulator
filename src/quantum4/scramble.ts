import { CUBE_ROTATIONS } from '../curvy/pieces';
import { ChunkMeter, type JumbleRules, jumbleWalk } from '../puzzle/jumble';
import { mulberry32 } from '../puzzle/moves';
import { cross, dot } from '../puzzle/vec';
import { type AxisId, EDGE_ORDER, type EdgeId, FACE_ORDER, type FaceId, QUANTUM_VARIANTS, type QuantumVariant } from './config';
import { EDGES, FACES, OPP_FACE } from './geometry';
import { neighbourPairs, stillJoined } from './neighbours';
import { type PieceSet, getPieceSet } from './pieces';
import { type QuantumMove, QuantumState, invertMove } from './state';

/** Length of the cube-shaped mixing stage. */
const MIX_MOVES = 240;
/** Short words tried before each choice in the mixing stage, and how many of the best are drawn from. */
const MIX_CANDIDATES = 40;
const MIX_SHORTLIST = 4;
/**
 * Length of the shape-shifting finish, extended (up to the limit) until enough surface pieces stick out
 * of the cube. The finish draws from the best few moves each step.
 */
const FINISH_MOVES = 16;
const FINISH_LIMIT = 36;
const FINISH_STICKING_OUT = 30;
const FINISH_SHORTLIST = 4;

/**
 * V1/V3-style centre splitting (see `splitCenters`): random short walks of at most this many moves are
 * tried, each followed by a turn that separates a joined centre pentagon from its triangle.
 */
const CHAIN_WALK_LEN = 8;
/** Total walks tried, and walks tried in a row without a new split before the phase gives up. */
const CHAIN_WALKS = 30000;
/** Walks without a new split before the last accepted word is undone and the search tries again from there. */
const CHAIN_STEP_BACK_AFTER = 1500;
/** No split turn exists in fewer moves than this (measured), so the cheaper scan starts after it. */
const CHAIN_MIN_BEFORE_SPLIT = 2;
/** Hits compared before one is accepted, and the walks spent looking for more once one is found. */
const CHAIN_POOL = 4;
const CHAIN_POOL_WALKS = 300;
/** Move budget of the phase, and the number of joined centre pairs it may leave. */
const CHAIN_MAX_MOVES = 130;
const CHAIN_LEAVE_JOINED = 1;
/** Once every face centre is broken up, the search goes on for this many more walks to split further pairs. */
const CHAIN_EXTRA_WALKS = 4000;
/** Splitting pairs on a face that is not broken up yet is worth this many times a pair on a face that is. */
const CHAIN_NEW_FACE_BONUS = 25;

/** Rounds of `splitRounds`, walks tried per round, rounds in a row allowed to fail, and cube-style turns between rounds. */
const ROUND_COUNT = 14;
const ROUND_WALKS = 5000;
const ROUND_MAX_MISSES = 4;
const ROUND_MIX = 3;
/** Cube-shaped turns between the edge lift and the cutting turn of a clean excursion, at most. */
const CLEAN_FREE_TURNS = 3;
/** The way back: search depth, nodes visited, and what counts as near cube shape. */
const RETURN_DEPTH = 4;
const RETURN_NODES = 800;
/** Hits per round that get a way-back search (it is the expensive part). */
const ROUND_RETURN_TRIES = 14;
const RETURN_FACES = 5;
const RETURN_PROTRUDING = 6;
/** After each accepted word at least this many faces must still turn, so the scramble never ends stuck. */
const CHAIN_KEEP_FACES = 2;

/** Per-variant data the scramble searches with: the pieces, which solved neighbours to split and how much each counts. */
interface ScrambleContext {
  readonly set: PieceSet;
  readonly pairs: readonly (readonly [number, number])[];
  /** Pairs between each center's pentagons and small center triangles (24 total, 4 per face; V3 and V4 only). */
  readonly centerPairs: readonly (readonly [number, number])[];
  /** The face each of `centerPairs` belongs to. */
  readonly centerPairFaces: readonly FaceId[];
  /**
   * Center pentagon-triangle pairs take a 7-move conjugate to split, so they are weighted highest;
   * small triangles next to trapezoids are weighted next so both triangle orbits mix thoroughly.
   */
  readonly weights: readonly number[];
  /**
   * True for the variants with a Central X on the one-way (chiral) outer pattern (V3). Their 7-move
   * conjugates are blocked at the second move, so the centres are split by `splitCenters` instead.
   */
  readonly chiralCenters: boolean;
}

const CONTEXTS = new Map<QuantumVariant, ScrambleContext>();

function scrambleContext(variant: QuantumVariant): ScrambleContext {
  let ctx = CONTEXTS.get(variant);
  if (!ctx) {
    const set = getPieceSet(variant);
    const kindOf = (id: number) => set.pieces[id].kind;
    const isCenterPair = (a: number, b: number) =>
      (kindOf(a) === 'cent_pent' && kindOf(b) === 'cent_tri') || (kindOf(a) === 'cent_tri' && kindOf(b) === 'cent_pent');
    const pairs = neighbourPairs(set);
    ctx = {
      set,
      pairs,
      centerPairs: pairs.filter(([a, b]) => isCenterPair(a, b)),
      centerPairFaces: pairs.filter(([a, b]) => isCenterPair(a, b)).map(([a]) => set.pieces[a].stickers[0].face),
      chiralCenters: QUANTUM_VARIANTS[variant].centralX && QUANTUM_VARIANTS[variant].outer === 'chiral',
      weights: pairs.map(([a, b]) => {
        if (isCenterPair(a, b)) return 10;
        if (kindOf(a) === 'small_tri' || kindOf(b) === 'small_tri') return 3;
        return 1;
      }),
    };
    CONTEXTS.set(variant, ctx);
  }
  return ctx;
}

const FACE_TURNS: readonly QuantumMove[] = FACE_ORDER.flatMap((axis) =>
  [2, -2, 4].map((steps) => ({ kind: 'face' as const, axis, steps })),
);
const FINISH_FACE_TURNS: readonly QuantumMove[] = FACE_ORDER.flatMap((axis) =>
  [2, -2, 4, 1, -1].map((steps) => ({ kind: 'face' as const, axis, steps })),
);
const FINISH_EDGE_TURNS: readonly QuantumMove[] = EDGE_ORDER.flatMap((axis) =>
  (['q+', 'q-', '1+', '1-', '2+', '2-'] as const).map((stop) => ({ kind: 'edge' as const, axis, stop })),
);

/**
 * Minimal 7-move cube-shaped conjugates per edge (`2 lift directions x 2 Central-X diagonals`).
 *
 * A 90° turn of an unlocked edge `e = (f1, f2)` lifts the `f1` and `f2` centers into the two side
 * layers `s1, s2` perpendicular to `e`, where their tilted Central-X cut planes align with the face
 * cuts. Turning `s1` (±90°) and `s2` (180°) places both isolated centers symmetrically on the opposite
 * face `o1` or `o2`, whose 180° turn slices through the Central-X and swaps halves between the two
 * centers before the setup unwinds back to cube shape.
 */
const CENTER_CONJUGATES = new Map<EdgeId, readonly (readonly QuantumMove[])[]>(
  EDGE_ORDER.map((axis) => {
    const { f1, f2 } = EDGES[axis];
    const o1 = OPP_FACE[f1];
    const o2 = OPP_FACE[f2];
    const c = cross(FACES[f1].normal, FACES[f2].normal);
    const s1 = FACE_ORDER.find((f) => dot(FACES[f].normal, c) > 0.9)!;
    const s2 = OPP_FACE[s1];
    const list: QuantumMove[][] = [
      // q- lift: diagonal 1 (via o2) and diagonal 2 (via o1)
      [
        { kind: 'edge', axis, stop: 'q-' },
        { kind: 'face', axis: s1, steps: 2 },
        { kind: 'face', axis: s2, steps: 4 },
        { kind: 'face', axis: o2, steps: 4 },
        { kind: 'face', axis: s2, steps: 4 },
        { kind: 'face', axis: s1, steps: -2 },
        { kind: 'edge', axis, stop: 'q+' },
      ],
      [
        { kind: 'edge', axis, stop: 'q-' },
        { kind: 'face', axis: s1, steps: -2 },
        { kind: 'face', axis: s2, steps: 4 },
        { kind: 'face', axis: o1, steps: 4 },
        { kind: 'face', axis: s2, steps: 4 },
        { kind: 'face', axis: s1, steps: 2 },
        { kind: 'edge', axis, stop: 'q+' },
      ],
      // q+ lift: diagonal 1 (via o2) and diagonal 2 (via o1)
      [
        { kind: 'edge', axis, stop: 'q+' },
        { kind: 'face', axis: s1, steps: 2 },
        { kind: 'face', axis: s2, steps: 4 },
        { kind: 'face', axis: o2, steps: 4 },
        { kind: 'face', axis: s2, steps: 4 },
        { kind: 'face', axis: s1, steps: -2 },
        { kind: 'edge', axis, stop: 'q-' },
      ],
      [
        { kind: 'edge', axis, stop: 'q+' },
        { kind: 'face', axis: s1, steps: -2 },
        { kind: 'face', axis: s2, steps: 4 },
        { kind: 'face', axis: o1, steps: 4 },
        { kind: 'face', axis: s2, steps: 4 },
        { kind: 'face', axis: s1, steps: 2 },
        { kind: 'edge', axis, stop: 'q-' },
      ],
    ];
    return [axis, list];
  }),
);

type Rng = () => number;

function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function joinedWeight(ctx: ScrambleContext, st: QuantumState): number {
  let sum = 0;
  for (let i = 0; i < ctx.pairs.length; i++) {
    if (stillJoined(st, ctx.pairs[i])) sum += ctx.weights[i];
  }
  return sum;
}

function applyWord(st: QuantumState, word: readonly QuantumMove[]): boolean {
  for (let i = 0; i < word.length; i++) {
    if (!st.applyMut(word[i]).ok) return false;
  }
  return true;
}

/**
 * Cube-shaped mixing with face quarter / half turns, 180° edge flips, and 7-move center-splitting
 * conjugates (90° edge lift -> isolate both centers -> 180° split -> unwind). Using both diagonals
 * of the conjugates splits all four Central-X pieces (2 pentagons + 2 small center triangles) apart
 * across every face while keeping the puzzle in cube shape.
 */
function mix(ctx: ScrambleContext, st: QuantumState, rng: Rng, moves: QuantumMove[]): void {
  while (moves.length < MIX_MOVES) {
    const before = joinedWeight(ctx, st);
    const centLeft = !ctx.chiralCenters && ctx.centerPairs.some((p) => stillJoined(st, p));
    const candidates: { word: QuantumMove[]; rank: number }[] = [];

    for (let k = 0; k < MIX_CANDIDATES; k++) {
      const trial = st.clone();
      const word: QuantumMove[] = [];
      let prev: AxisId | undefined = moves[moves.length - 1]?.axis;
      for (let setups = Math.floor(rng() * 4); setups > 0; setups--) {
        const turn = pick(rng, FACE_TURNS);
        if (turn.axis !== prev && trial.applyMut(turn).ok) {
          word.push(turn);
          prev = turn.axis;
        }
      }
      const free = EDGE_ORDER.filter((e) => e !== prev && trial.canTurn(e));
      if (free.length > 0) {
        if (centLeft && k % 2 === 0) {
          const eStart = Math.floor(rng() * free.length);
          let matched = false;
          for (let ei = 0; ei < free.length; ei++) {
            const edge = free[(eStart + ei) % free.length];
            const conjs = CENTER_CONJUGATES.get(edge)!;
            const baseIdx = rng() < 0.5 ? 0 : 2;
            let bestDiag: { word: QuantumMove[]; gain: number } | null = null;
            for (let d = 0; d < 2; d++) {
              const c = conjs[baseIdx + d];
              const t2 = trial.clone();
              if (!applyWord(t2, c) || !t2.isCubeShape()) break;
              const fullWord = [...word, ...c];
              const gain = (before - joinedWeight(ctx, t2)) / fullWord.length;
              if (!bestDiag || gain > bestDiag.gain) bestDiag = { word: fullWord, gain };
            }
            if (bestDiag) {
              candidates.push({ word: bestDiag.word, rank: bestDiag.gain + 0.6 + rng() * 0.2 });
              matched = true;
              break;
            }
          }
          if (matched) continue;
        }
        const flip: QuantumMove = { kind: 'edge', axis: pick(rng, free), stop: '2' };
        trial.applyMut(flip);
        word.push(flip);
      }
      if (word.length === 0) continue;
      const gain = (before - joinedWeight(ctx, trial)) / word.length;
      const flips = word[word.length - 1].kind === 'edge';
      candidates.push({ word, rank: gain + (flips ? 0.5 : 0) + rng() * 0.2 });
    }
    candidates.sort((a, b) => b.rank - a.rank);
    for (const move of pick(rng, candidates.slice(0, MIX_SHORTLIST)).word) {
      st.applyMut(move);
      moves.push(move);
    }
  }
}

/**
 * Shape-shifting finish: turn an edge (90°, or a 70.5° / 109.5° jumble), then turn a face through the
 * block it lifted. After a 90° edge turn the two faces sharing that edge lock and the others still
 * turn. Every move must leave at least two faces turnable, so the scramble never ends stuck.
 */
function shapeShift(ctx: ScrambleContext, st: QuantumState, rng: Rng, moves: QuantumMove[]): void {
  let lifted = new Set<number>();
  let wantFace = false;

  // Open on a 90° edge turn: drop any trailing face turns after the last edge move of the mixing stage,
  // and either replace a 180° flip with a 90° lift or undo the closing 90° edge move of a conjugate.
  while (moves.length > 0 && moves[moves.length - 1].kind === 'face') st.applyMut(invertMove(moves.pop()!));
  const lastEdge = moves[moves.length - 1];
  if (lastEdge?.kind === 'edge') {
    if (lastEdge.stop === '2') {
      st.applyMut(lastEdge); // a half turn undoes itself
      const quarter: QuantumMove = { kind: 'edge', axis: lastEdge.axis, stop: rng() < 0.5 ? 'q+' : 'q-' };
      lifted = new Set(st.applyMut(quarter).moving);
      moves[moves.length - 1] = quarter;
      wantFace = true;
    } else {
      const undo = invertMove(moves.pop()!);
      lifted = new Set(st.applyMut(undo).moving);
      wantFace = true;
    }
  }

  for (let done = 0; done < FINISH_LIMIT; done++) {
    if (done >= FINISH_MOVES && st.protruding() >= FINISH_STICKING_OUT) break;
    const prev = moves[moves.length - 1]?.axis;
    const beforeW = joinedWeight(ctx, st);
    const options = (pool: readonly QuantumMove[]) =>
      pool.flatMap((move) => {
        if (move.axis === prev) return [];
        const next = st.clone();
        const check = next.applyMut(move);
        if (!check.ok || next.unlockedFaces().length < 2) return [];
        const through = check.moving.some((id) => lifted.has(id));
        const splitBonus = Math.max(0, beforeW - joinedWeight(ctx, next)) * 2;
        // More of the puzzle out of shape is better, as is carrying the lifted block or splitting remaining pairs.
        const rank = next.protruding() + (through ? 15 : 0) + splitBonus + rng() * 20;
        return [{ move, moving: check.moving, rank, edgeFree: next.unlockedEdges().length > 0 }];
      });

    let found = options(wantFace ? FINISH_FACE_TURNS : FINISH_EDGE_TURNS);
    if (found.length === 0) found = options(wantFace ? FINISH_EDGE_TURNS : FINISH_FACE_TURNS);
    if (found.length === 0) break;
    // Keep an edge turnable whenever some move allows it.
    const open = found.filter((o) => o.edgeFree);
    if (open.length > 0) found = open;
    found.sort((a, b) => b.rank - a.rank);
    const choice = pick(rng, found.slice(0, FINISH_SHORTLIST));

    st.applyMut(choice.move);
    moves.push(choice.move);
    if (choice.move.kind === 'edge') lifted = new Set(choice.moving);
    wantFace = choice.move.kind === 'edge';
  }
}

const CHAIN_FACE_MOVES: readonly QuantumMove[] = FACE_ORDER.flatMap((axis) =>
  [2, -2, 4, 1, -1].map((steps) => ({ kind: 'face' as const, axis, steps })),
);
const CHAIN_EDGE_MOVES: readonly QuantumMove[] = EDGE_ORDER.flatMap((axis) =>
  (['q+', 'q-', '2', '1+', '1-', '2+', '2-'] as const).map((stop) => ({ kind: 'edge' as const, axis, stop })),
);
const CHAIN_MOVES_BY_AXIS = new Map<AxisId, readonly QuantumMove[]>(
  [...FACE_ORDER, ...EDGE_ORDER].map((axis) => [
    axis,
    [...CHAIN_FACE_MOVES, ...CHAIN_EDGE_MOVES].filter((m) => m.axis === axis),
  ]),
);
const CHAIN_AXES: readonly AxisId[] = [...FACE_ORDER, ...EDGE_ORDER];

/** The jumbling walk at the end of every scramble. */
const JUMBLE_WALK = { moves: 40, minFree: 2, walks: 3 };

const meter = new ChunkMeter(CUBE_ROTATIONS);

const JUMBLE_RULES: JumbleRules<QuantumState, QuantumMove, AxisId> = {
  clone: (s) => s.clone(),
  apply: (s, m) => void s.applyMut(m),
  // At least two faces must stay turnable: a position with fewer counts as locked.
  free: (s) => (s.unlockedFaces().length < 2 ? [] : CHAIN_AXES.filter((a) => s.canTurn(a))),
  moves: (_, axis) => CHAIN_MOVES_BY_AXIS.get(axis)!,
  labels: (s) => s.pieces.flatMap((p) => (p.surface ? [meter.label(s.orientation(p.id))] : [])),
};

type PlannedMove = (st: QuantumState, prev: AxisId | undefined) => QuantumMove | null;

const OPPOSITE_FACE_PAIRS: readonly (readonly [FaceId, FaceId])[] = [
  ['U', 'D'],
  ['F', 'B'],
  ['R', 'L'],
];

/** One chance in this many walks is the free random kind; the rest follow the skeleton. */
const CHAIN_SKELETON_SHARE = 0.85;

/**
 * Plan of a skeleton walk: optional 90°/180° face turn(s), both faces of an opposite pair turned by 45°
 * (either way each), then a 90° lift of a turnable edge. The moves after it are free.
 */
function skeletonPlan(rng: Rng): PlannedMove[] {
  const plan: PlannedMove[] = [];
  for (let k = Math.floor(rng() * 3); k > 0; k--) {
    const turn = pick(rng, FACE_TURNS);
    plan.push((st, prev) => (turn.axis !== prev && st.canTurn(turn.axis) ? turn : null));
  }
  const [a, b] = pick(rng, OPPOSITE_FACE_PAIRS);
  for (const axis of [a, b]) {
    const turn: QuantumMove = { kind: 'face', axis, steps: rng() < 0.5 ? 1 : -1 };
    plan.push((st) => (st.canTurn(axis) ? turn : null));
  }
  const stop = rng() < 0.5 ? ('q+' as const) : ('q-' as const);
  plan.push((st, prev) => {
    const open = EDGE_ORDER.filter((e) => e !== prev && st.canTurn(e));
    return open.length === 0 ? null : { kind: 'edge', axis: pick(rng, open), stop };
  });
  return plan;
}

/**
 * Splitting the four Central-X pieces of every V3 centre (the 24 pentagon-triangle pairs), the way
 * JordiDKubos shows at the end of his V3 video: get a centre into an edge position, then turn an edge
 * through it ("isolate the centre", 16:44-17:31).
 *
 * In the model such a turn exists only once opposite faces have been turned by 45° (`R L` quarter-ish
 * twists) and an edge lifted, and the puzzle cannot be walked back to cube shape afterwards, so the
 * phase runs last, from the mixed cube, and ends shape-shifted. A search over short random words finds
 * each one (the split turn is appended to the word that reaches it); a word is kept only if it separates
 * more pairs and leaves at least two faces turnable.
 */
function joinedCenterPairs(ctx: ScrambleContext, s: QuantumState) {
  return ctx.centerPairs.filter((p) => stillJoined(s, p));
}

/**
 * How far the face centres are broken up: per face the number of split pairs, counted up to two (one
 * small triangle completely cut loose from both pentagons), summed over the six faces (at most 12).
 */
function centerCover(ctx: ScrambleContext, s: QuantumState): number {
  const per = new Map<FaceId, number>();
  ctx.centerPairs.forEach((p, i) => {
    if (!stillJoined(s, p)) per.set(ctx.centerPairFaces[i], (per.get(ctx.centerPairFaces[i]) ?? 0) + 1);
  });
  let cover = 0;
  for (const face of FACE_ORDER) cover += Math.min(per.get(face) ?? 0, 2);
  return cover;
}

/** A random 90° / 180° face turn that can turn now (not the face just used), or null after a few misses. */
function randomCubeTurn(rng: Rng, s: QuantumState, prev: AxisId | undefined): QuantumMove | null {
  for (let tries = 0; tries < 10; tries++) {
    const turn = pick(rng, FACE_TURNS);
    if (turn.axis !== prev && s.canTurn(turn.axis)) return turn;
  }
  return null;
}

/** A random move on an axis that can turn now (not the one just used), or null after a few misses. */
function randomChainMove(rng: Rng, s: QuantumState, prev: AxisId | undefined): QuantumMove | null {
  for (let tries = 0; tries < 10; tries++) {
    const axis = pick(rng, CHAIN_AXES);
    if (axis !== prev && s.canTurn(axis)) return pick(rng, CHAIN_MOVES_BY_AXIS.get(axis)!);
  }
  return null;
}

/**
 * One random walk from `st` (mostly the skeleton above) that ends with a turn cutting one of the `pending`
 * pentagon-triangle pairs apart: the word, including that cut, and the state it reaches. Null if the walk
 * found none.
 */
function walkToSplit(
  st: QuantumState,
  rng: Rng,
  prevAxis: AxisId | undefined,
  pending: readonly (readonly [number, number])[],
  /** Only cube-shaped turns (90° / 180° faces) after the edge lift: those excursions can be walked back. */
  clean = false,
): { word: QuantumMove[]; state: QuantumState } | null {
  const trial = st.clone();
  const word: QuantumMove[] = [];
  let prev = prevAxis;
  // Most walks follow the shape every split found has: a 45° twist of two opposite faces, a 90° edge lift,
  // then free turns ("isolate the centre, then turn an edge through it").
  const plan = clean || rng() < CHAIN_SKELETON_SHARE ? skeletonPlan(rng) : [];
  for (let i = 0; i < (clean ? plan.length + CLEAN_FREE_TURNS : CHAIN_WALK_LEN); i++) {
    const planned = plan[i];
    const move: QuantumMove | null = planned
      ? planned(trial, prev)
      : clean
        ? randomCubeTurn(rng, trial, prev)
        : randomChainMove(rng, trial, prev);
    if (!move) return null;
    trial.applyMut(move);
    word.push(move);
    prev = move.axis;
    if (i < CHAIN_MIN_BEFORE_SPLIT || i < plan.length - 1) continue;

    // Is there a turn that now cuts a still-joined pentagon-triangle pair apart?
    const still = pending.filter((p) => stillJoined(trial, p));
    const splitting: AxisId[] = [];
    for (const axis of CHAIN_AXES) {
      if (axis === prev || (clean && axis.length !== 1)) continue;
      const check = trial.checkTurn(axis);
      if (!check.ok) continue;
      const moving = new Set(check.moving);
      if (still.some(([x, y]) => moving.has(x) !== moving.has(y))) splitting.push(axis);
    }
    if (splitting.length === 0) continue;
    const cutAxis = pick(rng, splitting);
    const cut = clean
      ? pick(rng, FACE_TURNS.filter((m) => m.axis === cutAxis))
      : pick(rng, CHAIN_MOVES_BY_AXIS.get(cutAxis)!);
    trial.applyMut(cut);
    word.push(cut);
    return { word, state: trial };
  }
  return null;
}

/** Cheap fingerprint of where every piece is (collisions are harmless: they only skip a state). */
function orientHash(s: QuantumState): number {
  let h1 = 0x811c9dc5;
  let h2 = 0x1234567;
  for (let i = 0; i < s.orients.length; i++) {
    h1 = Math.imul(h1 ^ s.orients[i], 16777619) >>> 0;
    h2 = (Math.imul(h2, 31) + s.orients[i] + 7) >>> 0;
  }
  return h1 * 4194304 + (h2 >>> 10);
}

/** Short word that brings a freshly split puzzle back close to cube shape, or null. */
function returnToCube(ctx: ScrambleContext, base: QuantumState, word: readonly QuantumMove[]): QuantumMove[] | null {
  const keep = joinedCenterPairs(ctx, base).length;
  // Moves worth trying: the undo of every move of the excursion, and any turn of the faces it used
  // (finishing the cut, completing or repeating a twist).
  const pool = new Map<string, QuantumMove>();
  const add = (m: QuantumMove) => pool.set(m.kind === 'face' ? `${m.axis}${m.steps}` : `${m.axis}:${m.stop}`, m);
  for (const m of word) {
    add(invertMove(m));
    if (m.kind === 'face') for (const steps of [2, -2, 4, 1, -1]) add({ kind: 'face', axis: m.axis, steps });
  }
  const moves = [...pool.values()];
  let best = null as { path: QuantumMove[]; protruding: number } | null;
  let frontier: { st: QuantumState; path: QuantumMove[] }[] = [{ st: base, path: [] }];
  const seen = new Set<number>([orientHash(base)]);
  let nodes = 0;
  for (let depth = 1; depth <= RETURN_DEPTH && nodes < RETURN_NODES; depth++) {
    const next: typeof frontier = [];
    for (const { st, path } of frontier) {
      for (const move of moves) {
        if (move.axis === path[path.length - 1]?.axis) continue;
        const t = st.clone();
        if (!t.applyMut(move).ok) continue;
        const key = orientHash(t);
        if (seen.has(key) || joinedCenterPairs(ctx, t).length > keep) continue;
        seen.add(key);
        nodes++;
        const p = [...path, move];
        next.push({ st: t, path: p });
        if (depth < 2 || t.unlockedFaces().length < RETURN_FACES) continue;
        const protruding = t.protruding();
        if (protruding <= RETURN_PROTRUDING && (!best || protruding < best.protruding)) best = { path: p, protruding };
      }
    }
    if (best) break;
    frontier = next;
  }
  return best ? best.path : null;
}

/**
 * Rounds of: a few cube-style face turns, a short excursion that breaks up a face centre that is still whole,
 * and the way back to (almost) cube shape. Splitting centre by centre this way reaches every face, which one
 * long shape-shifted excursion cannot.
 */
function splitRounds(ctx: ScrambleContext, st: QuantumState, rng: Rng, moves: QuantumMove[]): void {
  let misses = 0;
  for (let round = 0; round < ROUND_COUNT && misses < ROUND_MAX_MISSES; round++) {
    const cover = centerCover(ctx, st);
    if (cover >= 12) break;
    const pending = joinedCenterPairs(ctx, st);
    for (let k = 0; k < ROUND_MIX; k++) {
      const turn = pick(rng, FACE_TURNS);
      if (turn.axis !== moves[moves.length - 1]?.axis && st.canTurn(turn.axis)) {
        st.applyMut(turn);
        moves.push(turn);
      }
    }
    let done = false;
    let tries = 0;
    for (let walk = 0; walk < ROUND_WALKS && !done && tries < ROUND_RETURN_TRIES; walk++) {
      const hit = walkToSplit(st, rng, moves[moves.length - 1]?.axis, pending, true);
      if (!hit || centerCover(ctx, hit.state) <= cover) continue;
      tries++;
      const back = returnToCube(ctx, hit.state, hit.word);
      if (!back) continue;
      for (const m of [...hit.word, ...back]) {
        st.applyMut(m);
        moves.push(m);
      }
      done = true;
    }
    misses = done ? 0 : misses + 1;
  }
}

function splitCenters(ctx: ScrambleContext, st: QuantumState, rng: Rng, moves: QuantumMove[]): void {
  const joinedPairs = (s: QuantumState) => joinedCenterPairs(ctx, s);
  const coverOf = (s: QuantumState) => centerCover(ctx, s);

  let joined = joinedPairs(st);
  let cover = coverOf(st);
  let extraWalks = 0;
  /** Accepted words, so a stalled search can step back and try again. */
  const words: QuantumMove[][] = [];
  const start = moves.length;
  let sinceProgress = 0;
  let sinceFound = 0;
  /** The best state the search ever reached (stepping back can leave it worse). */
  const valueOf = (cv: number, left: number) => CHAIN_NEW_FACE_BONUS * cv + (24 - left);
  let peak = { value: valueOf(cover, joined.length), orients: st.orients.slice(), moves: moves.slice() };
  let pool: { word: QuantumMove[]; state: QuantumState; score: number }[] = [];

  const accept = () => {
    pool.sort((p, q) => q.score - p.score);
    const best = pool[0];
    st.orients.set(best.state.orients);
    moves.push(...best.word);
    words.push(best.word);
    joined = joinedPairs(st);
    cover = coverOf(st);
    pool = [];
    sinceProgress = 0;
    sinceFound = 0;
    if (valueOf(cover, joined.length) > peak.value) {
      peak = { value: valueOf(cover, joined.length), orients: st.orients.slice(), moves: moves.slice() };
    }
  };

  for (let walk = 0; walk < CHAIN_WALKS; walk++) {
    if (joined.length <= CHAIN_LEAVE_JOINED || moves.length - start >= CHAIN_MAX_MOVES) break;
    if (cover === 12 && ++extraWalks > CHAIN_EXTRA_WALKS) break;
    // Take the best of a few hits (or the best so far once the search for more has gone on long enough).
    if (pool.length >= CHAIN_POOL || (pool.length > 0 && ++sinceFound > CHAIN_POOL_WALKS)) {
      accept();
      continue;
    }
    if (++sinceProgress > CHAIN_STEP_BACK_AFTER) {
      const last = words.pop();
      if (!last) break;
      for (let i = last.length - 1; i >= 0; i--) {
        st.applyMut(invertMove(last[i]));
        moves.pop();
      }
      joined = joinedPairs(st);
      cover = coverOf(st);
      pool = [];
      sinceProgress = 0;
      sinceFound = 0;
      continue;
    }

    const hit = walkToSplit(st, rng, moves[moves.length - 1]?.axis, joined);
    if (!hit) continue;
    const { word, state: trial } = hit;
    const left = joinedPairs(trial).length;
    const faces = trial.unlockedFaces().length;
    const gained = coverOf(trial) - cover;
    // While some face centre is still whole only a hit that breaks one up counts; afterwards any new split.
    if ((cover < 12 ? gained > 0 : left < joined.length) && faces >= CHAIN_KEEP_FACES) {
      // Prefer many pairs split, a roomy puzzle (turnable faces and edges) and little sticking out.
      const score =
        CHAIN_NEW_FACE_BONUS * gained + 2 * (joined.length - left) + 3 * faces + trial.unlockedEdges().length - 0.15 * trial.protruding() - 0.3 * word.length;
      pool.push({ word, state: trial, score });
    }
  }
  if (pool.length > 0) accept();
  if (peak.value > valueOf(cover, joined.length)) {
    st.orients.set(peak.orients);
    moves.length = 0;
    moves.push(...peak.moves);
    joined = joinedPairs(st);
  }
}

/**
 * Scramble for an mf8 Quantum Cube (V4 unless `variant` says otherwise), following how solvers mix the
 * Quantum Cubes by hand: first mix thoroughly while the puzzle is still a cube (on V3 and V4 including
 * 7-move center-isolation conjugates that split all four Central-X pieces apart), then change its shape.
 * Every move is a legal turn from the solved state, and the same seed always gives the same list.
 */
export function generateQuantumScramble(
  seed = (Math.random() * 0xffffffff) >>> 0,
  variant: QuantumVariant = 'v4',
): QuantumMove[] {
  const ctx = scrambleContext(variant);
  const rng = mulberry32(seed);
  const st = new QuantumState(ctx.set.pieces);
  const moves: QuantumMove[] = [];
  mix(ctx, st, rng, moves);
  // Where the jumbling walk may start: after the variant's own finish, or before it if that finish got stuck.
  const mixed = { st: st.clone(), moves: [...moves] };
  if (ctx.chiralCenters) {
    splitRounds(ctx, st, rng, moves);
    if (centerCover(ctx, st) < 12) splitCenters(ctx, st, rng, moves);
  }
  else shapeShift(ctx, st, rng, moves);
  // Last, the jumbling walk, which breaks the cube into small chunks (see puzzle/jumble.ts).
  const finished = { st, moves };
  const ends = (ctx.chiralCenters ? [finished] : [finished, mixed]).map((from) => {
    const walk = jumbleWalk(from.st, JUMBLE_RULES, rng, JUMBLE_WALK, from.moves[from.moves.length - 1]?.axis);
    return { score: walk.score, moves: [...from.moves, ...walk.moves] };
  });
  return ends.reduce((a, b) => (b.score < a.score ? b : a)).moves;
}
