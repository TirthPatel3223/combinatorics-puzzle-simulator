import { CUBE_GROUP } from '../gear3/geometry';
import type { Gear3Move } from '../gear3/moves';
import { generateGear3Scramble } from '../gear3/scramble';
import { Gear3State } from '../gear3/state';
import { DODECA_FACES } from './config';
import { GEAR_MEGAMINX_MODEL as MODEL } from './model';
import { type Vec3, dot } from '../puzzle/vec';

/** Bodies: 0-25 the pieces, 26-37 the cogs. Pairs that touch in the solved puzzle, by kind. */
export const NEIGHBOURS: Record<string, [number, number][]> = {};
for (const a of MODEL.pieces) {
  for (const b of MODEL.pieces) {
    if (b.id >= a.id) continue;
    const d = Math.hypot(...a.homePos.map((v, i) => v - b.homePos[i]));
    if (d > 1.01) continue;
    (NEIGHBOURS[[a.kind, b.kind].sort().join('-')] ??= []).push([a.id, b.id]);
    for (const [e, o] of [[a, b], [b, a]]) {
      if (e.edgeIndex >= 0 && o.kind === 'corner') (NEIGHBOURS['cog-corner'] ??= []).push([26 + e.edgeIndex, o.id]);
    }
  }
  if (a.edgeIndex >= 0) (NEIGHBOURS['cog-base'] ??= []).push([26 + a.edgeIndex, a.id]);
}

/** Pose relative to the solved puzzle. A cog counts as turned when it is not at its own solved spin, although its star looks the same. */
const together = (s: Gear3State, a: number, b: number): boolean => {
  const rel = (i: number): [number, number] => {
    const id = i < 26 ? i : MODEL.edges[i - 26].id;
    return [CUBE_GROUP.mul(s.ori[id], CUBE_GROUP.inv[MODEL.pieces[id].homeOri]), i < 26 ? 0 : s.spin[i - 26]];
  };
  const [p, q] = [rel(a), rel(b)];
  return p[0] === q[0] && p[1] === q[1];
};

/** The six pieces that carry a colour: two corners, a centre and three edge bases. */
const SIDES = DODECA_FACES.map((f) => {
  const n = f.normal as Vec3;
  const reach = (k: string) => (k === 'edge' ? 0.7 : 0.8);
  return MODEL.pieces.filter((p) => dot(p.homePos, n) / Math.hypot(...n) > reach(p.kind));
});

export interface Mixing {
  /** Neighbouring pairs still together, by kind. */
  readonly together: Record<string, number>;
  /** Most bodies (of 38) still joined as in the solved puzzle. */
  readonly chunk: number;
  /** Most pieces (of 6) of one colour still lying together. */
  readonly calmest: number;
}

export function mixing(s: Gear3State): Mixing {
  const root = Array.from({ length: 38 }, (_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : find(root[i]));
  const counts: Record<string, number> = {};
  for (const [kind, pairs] of Object.entries(NEIGHBOURS)) {
    const still = pairs.filter(([a, b]) => together(s, a, b));
    counts[kind] = still.length;
    for (const [a, b] of still) root[find(a)] = find(b);
  }
  const size = Array<number>(38).fill(0);
  for (let i = 0; i < 38; i++) size[find(i)]++;
  let calmest = 0;
  for (const side of SIDES) {
    const poses = new Map<number, number>();
    for (const p of side) {
      const r = CUBE_GROUP.mul(s.ori[p.id], CUBE_GROUP.inv[p.homeOri]);
      poses.set(r, (poses.get(r) ?? 0) + 1);
    }
    calmest = Math.max(calmest, ...poses.values());
  }
  return { together: counts, chunk: Math.max(...size), calmest };
}

/** Twenty random turns from the solved puzzle. The puzzle has few states, so a draw that happens to leave a big piece of it whole is drawn again. */
export function gearMegaminxScramble(rng: () => number): Gear3Move[] {
  for (;;) {
    const moves = generateGear3Scramble(MODEL, rng);
    const m = mixing(Gear3State.solved(MODEL).applyAll(moves));
    if (m.chunk <= 5 && m.calmest <= 3) return moves;
  }
}
