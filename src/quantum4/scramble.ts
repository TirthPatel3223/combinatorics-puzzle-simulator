import { mulberry32 } from '../puzzle/moves';
import { type AxisId, EDGE_ORDER, FACE_ORDER } from './config';
import { NEIGHBOUR_PAIRS, stillJoined } from './neighbours';
import { QUANTUM_PIECES } from './pieces';
import { type QuantumMove, QuantumState, invertMove } from './state';

/** Length of the cube-shaped mixing stage. */
const MIX_MOVES = 200;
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

/** The small triangles are the pieces that stay together longest, so splitting them counts double. */
const PAIR_WEIGHT = NEIGHBOUR_PAIRS.map(([a, b]) =>
  QUANTUM_PIECES[a].kind === 'small_tri' || QUANTUM_PIECES[b].kind === 'small_tri' ? 2 : 1,
);

const FACE_TURNS: readonly QuantumMove[] = FACE_ORDER.flatMap((axis) =>
  [2, -2, 4].map((steps) => ({ kind: 'face' as const, axis, steps })),
);
const FINISH_FACE_TURNS: readonly QuantumMove[] = FACE_ORDER.flatMap((axis) =>
  [2, -2, 4, 1, -1].map((steps) => ({ kind: 'face' as const, axis, steps })),
);
const FINISH_EDGE_TURNS: readonly QuantumMove[] = EDGE_ORDER.flatMap((axis) =>
  (['q+', 'q-', '1+', '1-', '2+', '2-'] as const).map((stop) => ({ kind: 'edge' as const, axis, stop })),
);

type Rng = () => number;

function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function joinedWeight(st: QuantumState): number {
  return NEIGHBOUR_PAIRS.reduce((sum, pair, i) => sum + (stillJoined(st, pair) ? PAIR_WEIGHT[i] : 0), 0);
}

/**
 * Cube-shaped mixing with face quarter / half turns and 180° edge flips. Edges only unlock after the
 * right face turns, so each choice is a short word (up to three face turns, then a flip), and the
 * words that split the most still-joined neighbours per move are preferred. Random turning alone
 * needs far more moves and still leaves the small triangles in groups.
 */
function mix(st: QuantumState, rng: Rng, moves: QuantumMove[]): void {
  while (moves.length < MIX_MOVES) {
    const before = joinedWeight(st);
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
        const flip: QuantumMove = { kind: 'edge', axis: pick(rng, free), stop: '2' };
        trial.applyMut(flip);
        word.push(flip);
      }
      if (word.length === 0) continue;
      const gain = (before - joinedWeight(trial)) / word.length;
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
function shapeShift(st: QuantumState, rng: Rng, moves: QuantumMove[]): void {
  let lifted = new Set<number>();
  let wantFace = false;

  // Open on a 90° edge turn: drop any face turns after the last 180° flip of the mixing stage, and turn
  // that edge 90° instead, since it is certainly free there.
  while (moves.length > 0 && moves[moves.length - 1].kind === 'face') st.applyMut(invertMove(moves.pop()!));
  const flip = moves[moves.length - 1];
  if (flip?.kind === 'edge') {
    st.applyMut(flip); // a half turn undoes itself
    const quarter: QuantumMove = { kind: 'edge', axis: flip.axis, stop: rng() < 0.5 ? 'q+' : 'q-' };
    lifted = new Set(st.applyMut(quarter).moving);
    moves[moves.length - 1] = quarter;
    wantFace = true;
  }

  for (let done = moves.length - MIX_MOVES; done < FINISH_LIMIT; done++) {
    if (done >= FINISH_MOVES && st.protruding() >= FINISH_STICKING_OUT) break;
    const prev = moves[moves.length - 1]?.axis;
    const options = (pool: readonly QuantumMove[]) =>
      pool.flatMap((move) => {
        if (move.axis === prev) return [];
        const next = st.clone();
        const check = next.applyMut(move);
        if (!check.ok || next.unlockedFaces().length < 2) return [];
        const through = check.moving.some((id) => lifted.has(id));
        // More of the puzzle out of shape is better, as is a face that carries the lifted block with it.
        const rank = next.protruding() + (through ? 15 : 0) + rng() * 20;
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

/**
 * Scramble for mf8 Quantum Cube V4, following how solvers mix the Quantum Cubes by hand: first mix
 * thoroughly while the puzzle is still a cube, then change its shape. Every move is a legal turn
 * from the solved state, and the same seed always gives the same list.
 */
export function generateQuantumScramble(seed = (Math.random() * 0xffffffff) >>> 0): QuantumMove[] {
  const rng = mulberry32(seed);
  const st = new QuantumState();
  const moves: QuantumMove[] = [];
  mix(st, rng, moves);
  shapeShift(st, rng, moves);
  return moves;
}
