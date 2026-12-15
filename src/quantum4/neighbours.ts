import { type Vec3, dot, length, sub } from '../puzzle/vec';
import { type PieceSet, type QuantumPiece, getPieceSet } from './pieces';
import { type QuantumState } from './state';

/** Length shared by two polygon edges on the same line (0 when they are not on one line). */
function sharedLength(a0: Vec3, a1: Vec3, b0: Vec3, b1: Vec3): number {
  const d = sub(a1, a0);
  const len = length(d);
  const u: Vec3 = [d[0] / len, d[1] / len, d[2] / len];
  for (const p of [b0, b1]) {
    const r = sub(p, a0);
    const t = dot(r, u);
    if (length(sub(r, [t * u[0], t * u[1], t * u[2]])) > 2e-3) return 0;
  }
  const s0 = dot(sub(b0, a0), u);
  const s1 = dot(sub(b1, a0), u);
  return Math.max(0, Math.min(len, Math.max(s0, s1)) - Math.max(0, Math.min(s0, s1)));
}

function stickersTouch(a: readonly Vec3[], b: readonly Vec3[]): boolean {
  return a.some((a0, i) =>
    b.some((b0, j) => sharedLength(a0, a[(i + 1) % a.length], b0, b[(j + 1) % b.length]) > 0.02),
  );
}

function pairsOf(surface: readonly QuantumPiece[]): readonly (readonly [number, number])[] {
  return surface.flatMap((p, i) =>
    surface
      .slice(i + 1)
      .filter((q) => p.stickers.some((s) => q.stickers.some((t) => s.face === t.face && stickersTouch(s.verts, t.verts))))
      .map((q) => [p.id, q.id] as const),
  );
}

const PAIRS = new Map<PieceSet, readonly (readonly [number, number])[]>();

/** Pairs of surface pieces that sit side by side on a face of a variant's solved cube. */
export function neighbourPairs(set: PieceSet): readonly (readonly [number, number])[] {
  let pairs = PAIRS.get(set);
  if (!pairs) PAIRS.set(set, (pairs = pairsOf(set.surface)));
  return pairs;
}

/** Pairs of V4 surface pieces that sit side by side on a face of the solved cube. */
export const NEIGHBOUR_PAIRS: readonly (readonly [number, number])[] = neighbourPairs(getPieceSet('v4'));

/**
 * True when two solved neighbours have been turned by the same net rotation, so they still sit
 * together exactly as when solved.
 */
export function stillJoined(state: QuantumState, [a, b]: readonly [number, number]): boolean {
  return state.orients[a] === state.orients[b];
}
