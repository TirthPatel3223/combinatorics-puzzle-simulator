import { CUBE_ROTATIONS } from '../curvy/pieces';
import { ChunkMeter, largestChunk } from '../puzzle/jumble';
import { type PieceDef } from './pieces';
import { type MixupState } from './state';

/** Two pieces that touch along a cut on a face of the solved cube. */
export interface Neighbours {
  readonly a: number;
  readonly b: number;
  /** What lies between them: a middle plane through the centre of the cube, or any other cut. */
  readonly across: 'middle' | 'other';
}

const EPS = 1e-6;

/** The rectangle a piece covers on a face: [min, max] along the two axes of the face. */
function patch(p: PieceDef, normal: readonly number[]): readonly (readonly [number, number])[] | null {
  const ax = normal.findIndex((x) => x !== 0);
  const top = p.poly.vertices.filter((v) => v[ax] * normal[ax] > 1 - EPS);
  if (top.length < 3) return null;
  return [0, 1, 2].filter((k) => k !== ax).map((k) => [Math.min(...top.map((v) => v[k])), Math.max(...top.map((v) => v[k]))] as const);
}

export function homeNeighbours(pieces: readonly PieceDef[]): Neighbours[] {
  const out = new Map<string, Neighbours>();
  for (const normal of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const on = pieces.flatMap((p, i) => {
      const r = p.stickers.some((s) => s.normal.every((x, k) => x === normal[k])) ? patch(p, normal) : null;
      return r ? [{ i, r }] : [];
    });
    for (const p of on) {
      for (const q of on) {
        if (q.i <= p.i) continue;
        for (const k of [0, 1]) {
          const other = 1 - k;
          const overlap = Math.min(p.r[other][1], q.r[other][1]) - Math.max(p.r[other][0], q.r[other][0]);
          const at = Math.abs(p.r[k][1] - q.r[k][0]) < EPS ? p.r[k][1] : Math.abs(q.r[k][1] - p.r[k][0]) < EPS ? p.r[k][0] : null;
          if (overlap > EPS && at !== null) out.set(`${p.i},${q.i}`, { a: p.i, b: q.i, across: Math.abs(at) < EPS ? 'middle' : 'other' });
        }
      }
    }
  }
  return [...out.values()];
}

export interface Mixing {
  /** Share of home neighbours that still sit side by side as they did. */
  readonly joined: number;
  /** The same for the neighbours across a middle plane, which are the hard ones to part. */
  readonly joinedMiddle: number;
  /** Share of the pieces in the largest rigid cube-shaped chunk. */
  readonly chunk: number;
  /** Over the six faces, the largest share of one face's stickers that still move as one. */
  readonly calmestFace: number;
}

const meter = new ChunkMeter(CUBE_ROTATIONS);
const NEIGHBOURS = new WeakMap<readonly PieceDef[], Neighbours[]>();

export function neighboursOf(state: MixupState): Neighbours[] {
  let n = NEIGHBOURS.get(state.pieces);
  if (!n) NEIGHBOURS.set(state.pieces, (n = homeNeighbours(state.pieces)));
  return n;
}

export function mixing(state: MixupState): Mixing {
  const all = neighboursOf(state);
  const together = all.filter((n) => state.getOrientationIndex(n.a) === state.getOrientationIndex(n.b));
  const share = (kind: 'middle' | null): number => {
    const total = all.filter((n) => !kind || n.across === kind).length;
    return total ? together.filter((n) => !kind || n.across === kind).length / total : 0;
  };
  let calmestFace = 0;
  const byFace = new Map<string, number[]>();
  state.pieces.forEach((p, i) => {
    for (const s of p.stickers) byFace.set(s.face, [...(byFace.get(s.face) ?? []), state.getOrientationIndex(i)]);
  });
  for (const list of byFace.values()) {
    const n = new Map<number, number>();
    for (const o of list) n.set(o, (n.get(o) ?? 0) + 1);
    calmestFace = Math.max(calmestFace, Math.max(...n.values()) / list.length);
  }
  return {
    joined: share(null),
    joinedMiddle: share('middle'),
    chunk: largestChunk(state.pieces.map((_, i) => meter.label(state.getPieceMatrix(i)))),
    calmestFace,
  };
}
