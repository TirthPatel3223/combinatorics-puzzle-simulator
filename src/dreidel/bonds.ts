import type { Vec3 } from '../puzzle/vec';
import { signature } from './geometry';
import type { DreidelModel } from './pieces';
import type { DreidelState } from './state';

/**
 * Bonds: pairs of pieces that touch when solved. A pair is still bonded when both have the same
 * orientation, i.e. they have not moved relative to each other. A scramble that leaves bonds intact
 * leaves blocks (a corner with its triangles, an edge triple) for the solver to find ready-made.
 */

export interface Bond {
  readonly a: number;
  readonly b: number;
  /** Both pieces are cells of the same corner unit. */
  readonly sameUnit: boolean;
}

const GRID = 56;

export function solvedBonds(model: DreidelModel): Bond[] {
  const id = new Map<string, number>();
  model.pieces.forEach((p) => id.set(p.signature, p.id));
  const at = (i: number, j: number, k: number): number => {
    const p: Vec3 = [((i + 0.5) / GRID) * 2 - 1, ((j + 0.5) / GRID) * 2 - 1, ((k + 0.5) / GRID) * 2 - 1];
    return id.get(signature(p)) ?? -1;
  };
  const seen = new Set<string>();
  const out: Bond[] = [];
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      for (let k = 0; k < GRID; k++) {
        const a = at(i, j, k);
        for (const [di, dj, dk] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
          if (i + di >= GRID || j + dj >= GRID || k + dk >= GRID) continue;
          const b = at(i + di, j + dj, k + dk);
          if (a === b || a < 0 || b < 0) continue;
          const key = a < b ? `${a},${b}` : `${b},${a}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const sa = model.pieces[a].signature;
          const sb = model.pieces[b].signature;
          out.push({ a: Math.min(a, b), b: Math.max(a, b), sameUnit: sa[0] === 'u' && sb[0] === 'u' && sa.split(':')[0] === sb.split(':')[0] });
        }
      }
    }
  }
  return out;
}

/** How many bonds survive in a state (both pieces still in the same relative pose). */
export function bondsKept(bonds: readonly Bond[], st: DreidelState): { all: number; unit: number } {
  let all = 0;
  let unit = 0;
  for (const b of bonds) {
    if (st.orient[b.a] === st.orient[b.b]) {
      all++;
      if (b.sameUnit) unit++;
    }
  }
  return { all, unit };
}
