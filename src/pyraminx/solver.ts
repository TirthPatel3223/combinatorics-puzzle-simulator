/**
 * The whole state space without the tips: 933,120 positions (6 edges in 360 even orders, 32 flips,
 * 4 axial twists of 3), and the least number of layer turns from solved to each, by breadth-first
 * search. The move tables are read off the engine's own geometry, so nothing is transcribed by hand.
 *
 * A position is `edges * 81 + axial`: edges = the order of the six pieces (0..719) * 64 + six flip
 * bits, axial = the four twists as a base-3 number.
 */

import { dot, mat3Vec } from '../puzzle/vec';
import { FACES, GROUP, type Move, moveElement, turnPoint } from './geometry';
import { PIECES } from './pieces';

/** The eight layer turns, two per vertex: U U' L L' R R' B B'. */
export const LAYER_MOVES: readonly Move[] = [0, 1, 2, 3].flatMap((v) => [
  { v, tip: false, k: 1 } as const,
  { v, tip: false, k: -1 } as const,
]);

export const POSITIONS = 933_120;
/** The longest optimal solution (without tips). */
export const GODS_NUMBER = 11;

const EDGES = PIECES.filter((p) => p.kind === 'edge');

/** Where a move takes each edge slot, and whether it flips the piece on the way. */
function edgeAction(m: Move): { to: number[]; flip: number[] } {
  const to: number[] = [];
  const flip: number[] = [];
  for (const edge of EDGES) {
    const carried = edge.layers.includes(m.v);
    const point = carried ? turnPoint(edge.rep, m) : edge.rep;
    const dest = EDGES.findIndex((e) => Math.hypot(e.rep[0] - point[0], e.rep[1] - point[1], e.rep[2] - point[2]) < 1e-6);
    // a slot's reference sticker is its first: does the turn put that face on the new slot's reference?
    const n = FACES[edge.stickers[0].face].n;
    const turned = carried ? mat3Vec(GROUP[moveElement(m)], n) : n;
    to.push(dest);
    flip.push(dot(turned, FACES[EDGES[dest].stickers[0].face].n) > 0.9 ? 0 : 1);
  }
  return { to, flip };
}

const FACTORIAL = [120, 24, 6, 2, 1, 1];

/** Rank of a permutation of 0..5. */
function rank(order: readonly number[]): number {
  let r = 0;
  for (let i = 0; i < 5; i++) {
    let smaller = 0;
    for (let j = i + 1; j < 6; j++) if (order[j] < order[i]) smaller++;
    r += smaller * FACTORIAL[i];
  }
  return r;
}

function unrank(r: number): number[] {
  const left = [0, 1, 2, 3, 4, 5];
  return FACTORIAL.map((f) => {
    const i = Math.floor(r / f);
    r %= f;
    return left.splice(i, 1)[0];
  });
}

export interface Tables {
  /** The position after move m (an index into LAYER_MOVES). */
  next(position: number, m: number): number;
  /** Least layer turns from solved to each position; 255 for positions that cannot be reached. */
  readonly depth: Uint8Array;
  /** Every reachable position, in order of depth. */
  readonly reachable: Int32Array;
}

function build(): Tables {
  // edge table: edgeNext[edges * 4 + v] is the edges coordinate after turning vertex v clockwise
  const edgeNext = new Int32Array(720 * 64 * 4);
  for (let v = 0; v < 4; v++) {
    const { to, flip } = edgeAction(LAYER_MOVES[2 * v]);
    let flipDelta = 0;
    for (let s = 0; s < 6; s++) flipDelta |= flip[s] << to[s];
    const moved = new Int32Array(64);
    for (let bits = 0; bits < 64; bits++) {
      let out = 0;
      for (let s = 0; s < 6; s++) out |= ((bits >> s) & 1) << to[s];
      moved[bits] = out ^ flipDelta;
    }
    const order = new Array<number>(6);
    for (let p = 0; p < 720; p++) {
      const from = unrank(p);
      for (let s = 0; s < 6; s++) order[to[s]] = from[s];
      const q = rank(order);
      for (let bits = 0; bits < 64; bits++) edgeNext[(p * 64 + bits) * 4 + v] = q * 64 + moved[bits];
    }
  }

  const next = (position: number, m: number): number => {
    const v = m >> 1;
    const clockwiseTurns = m & 1 ? 2 : 1;
    let edges = Math.floor(position / 81);
    for (let t = 0; t < clockwiseTurns; t++) edges = edgeNext[edges * 4 + v];
    const axial = position % 81;
    const place = 3 ** v;
    const twist = Math.floor(axial / place) % 3;
    return edges * 81 + axial + (((twist + clockwiseTurns) % 3) - twist) * place;
  };

  const depth = new Uint8Array(720 * 64 * 81).fill(255);
  const reachable = new Int32Array(POSITIONS);
  depth[0] = 0;
  let size = 1;
  for (let head = 0; head < size; head++) {
    const p = reachable[head];
    for (let m = 0; m < 8; m++) {
      const q = next(p, m);
      if (depth[q] === 255) {
        depth[q] = depth[p] + 1;
        reachable[size++] = q;
      }
    }
  }
  if (size !== POSITIONS) throw new Error(`the Pyraminx has ${size} positions, expected ${POSITIONS}`);
  return { next, depth, reachable };
}

let cached: Tables | null = null;

/** Built on first use (about a quarter of a second) and kept. */
export const tables = (): Tables => (cached ??= build());
