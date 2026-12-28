/**
 * Planning bar turns. The bar on a cube face is two congruent half edges pointing opposite ways, so for collisions
 * a bar is just its direction modulo a half turn: 4 directions per face, 4^6 = 4096 layouts of the six bars. Bar
 * turns never touch the core's cap posts (checked in the tests), so whether a bar turn is free depends only on the
 * layout, and a breadth-first search over the layouts finds the shortest way to line the bars up for a core turn
 * or back into the pyramid.
 */
import { sweep45Hits } from './collide';
import { EDGE_OF_FACE, HALVES, dirVec, faceAxis } from './geometry';
import { type Notated, edgeMove } from './notation';
import type { DiscreteState } from './state';

/** A layout: per cube face, the bar's direction modulo 4 (45 degree steps). */
export type Layout = readonly number[];

const mod = (n: number, m: number) => ((n % m) + m) % m;

/** hit[face][dir][sense][other][otherDir]: does the bar sweeping 45 degrees from dir (sense 0: +, 1: -) hit the other bar? */
let hitTable: boolean[][][][][] | null = null;

function table(): boolean[][][][][] {
  if (hitTable) return hitTable;
  hitTable = Array.from({ length: 6 }, (_, face) =>
    Array.from({ length: 4 }, (_, dir) =>
      [1, -1].map((sense) => {
        const axis = sense > 0 ? face : face ^ 1;
        return Array.from({ length: 6 }, (_, other) =>
          Array.from({ length: 4 }, (_, odir) => {
            if (other === face) return false;
            for (const a of [dir, dir + 4])
              for (const b of [odir, odir + 4])
                if (sweep45Hits({ kind: 'half', slot: { face, dir: a } }, axis, 0, { kind: 'half', slot: { face: other, dir: b } })) return true;
            return false;
          }),
        );
      }),
    ),
  );
  return hitTable;
}

/**
 * The layout of the bars, or null when some face does not hold one straight bar (two halves pointing opposite
 * ways): a core turn from a diagonal pose can leave bent bars, which this planner does not handle.
 */
export function layoutOf(st: DiscreteState): number[] | null {
  const out: number[] = [];
  for (let f = 0; f < 6; f++) {
    const on = st.onFace(f);
    if (on.length !== 2 || mod(st.halves[on[0]].dir - st.halves[on[1]].dir, 8) !== 4) return null;
    out.push(mod(st.halves[on[0]].dir, 4));
  }
  return out;
}

/** Can the bar on `face` turn `steps` x 45 degrees (positive = anticlockwise from outside) in this layout? */
export function barTurnFree(layout: Layout, face: number, steps: number, t: readonly boolean[][][][][] = table()): boolean {
  const sense = steps > 0 ? 0 : 1;
  for (let k = 0; k < Math.abs(steps); k++) {
    const d = mod(layout[face] + Math.sign(steps) * k, 4);
    for (let o = 0; o < 6; o++) if (o !== face && t[face][d][sense][o][layout[o]]) return false;
  }
  return true;
}

/** Edge turns a plan may use (anticlockwise steps): 45 and 90 degrees either way, and 180. */
const TURNS = [1, -1, 2, -2, 4];

const encode = (l: Layout) => l.reduce((acc, d, i) => acc | (d << (2 * i)), 0);

/**
 * The fewest bar turns taking `start` to a layout that satisfies `goal`, as (face, anticlockwise steps) pairs, or
 * null if none exists. Ties are broken by `rng`, so repeated plans vary. `hits`: the table of other bars than ours.
 */
export function planLayout(start: Layout, goal: (l: Layout) => boolean, rng: () => number = Math.random, hits?: readonly boolean[][][][][]): { face: number; steps: number }[] | null {
  if (goal(start)) return [];
  const prev = new Map<number, { from: number; face: number; steps: number }>();
  const startKey = encode(start);
  prev.set(startKey, { from: -1, face: -1, steps: 0 });
  let frontier: number[][] = [[...start]];
  while (frontier.length) {
    const next: number[][] = [];
    for (const l of frontier) {
      const key = encode(l);
      const moves: [number, number][] = [];
      for (let f = 0; f < 6; f++) for (const s of TURNS) moves.push([f, s]);
      for (let i = moves.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [moves[i], moves[j]] = [moves[j], moves[i]];
      }
      for (const [f, s] of moves) {
        const n = [...l];
        n[f] = mod(n[f] + s, 4);
        const nk = encode(n);
        if (prev.has(nk) || !barTurnFree(l, f, s, hits)) continue;
        prev.set(nk, { from: key, face: f, steps: s });
        if (goal(n)) {
          const path: { face: number; steps: number }[] = [];
          for (let k = nk; k !== startKey; ) {
            const p = prev.get(k)!;
            path.unshift({ face: p.face, steps: p.steps });
            k = p.from;
          }
          return path;
        }
        next.push(n);
      }
    }
    frontier = next;
  }
  return null;
}

/** Is a bar on `face` with direction `dir` lined up along `axis`? */
export const alongAxis = (face: number, dir: number, axis: number): boolean => {
  const v = dirVec(face, mod(dir, 8));
  return Math.abs(v[axis]) === 1 && v[(axis + 1) % 3] === 0 && v[(axis + 2) % 3] === 0;
};

/** Goal: the four side bars of `axis` point along it (the core half turn about `axis` is then possible). */
export const linedUp = (axis: number) => (l: Layout) => l.every((d, f) => faceAxis(f) === axis || alongAxis(f, d, axis));

const HOME_DIR: readonly number[] = Array.from({ length: 6 }, (_, f) => mod(HALVES.find((h) => h.home.face === f)!.home.dir, 4));
/** Goal: every bar lies along its tetrahedron edge (the pyramid shape). */
export const pyramid = (l: Layout) => l.every((d, f) => d === HOME_DIR[f]);

/** Goal: at most one bar still lies along its tetrahedron edge. */
export const outOfShape = (l: Layout) => l.filter((d, f) => d === HOME_DIR[f]).length <= 1;

/** The plan as moves in the notation (a positive step count is anticlockwise; the notation counts clockwise). */
export const planMoves = (plan: readonly { face: number; steps: number }[]): Notated[] =>
  plan.map((p) => edgeMove(EDGE_OF_FACE[p.face], -p.steps));
