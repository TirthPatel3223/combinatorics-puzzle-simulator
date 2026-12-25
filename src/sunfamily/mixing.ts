/**
 * How mixed a position is: which pieces that touch on the solved puzzle still sit together as they did
 * there, for each kind of pair, and how large the largest block of them is.
 *
 * On this core two rotations are never quite equal, so a "chunk" (src/puzzle/jumble.ts) is found from
 * neighbours: two pieces are together when, in the chart of a face that holds both, one lies relative
 * to the other as at home. Pieces joined by such pairs make one block.
 */

import { type Mat3, mat3Mul, mat3Transpose } from '../puzzle/vec';
import { INSIDE, type Model, type SunState } from './state';
import { SHAPES, shapeKind } from './pieces';
import { SLOTS } from './geometry';

export interface Pair {
  readonly a: number;
  readonly b: number;
  /** e.g. "edge-kite"; the kinds in alphabetical order. */
  readonly kind: string;
  /** Rotation of b seen from a, at home. */
  readonly between: Mat3;
}

const relative = (a: Mat3, b: Mat3): Mat3 => mat3Mul(mat3Transpose(a), b);
const cache = new WeakMap<Model, readonly Pair[]>();

/** Every two sticker pieces that share a groove on some face of the solved puzzle. */
export function touchingPairs(model: Model): readonly Pair[] {
  const known = cache.get(model);
  if (known) return known;
  const out: Pair[] = [];
  const seen = new Set<string>();
  model.geometry.faces.forEach((_, f) => {
    // the pieces around the face by slot, from the middle of their sticker in the face's chart
    const ring = { petal: new Array<number>(SLOTS), rim: new Array<number>(SLOTS), kite: new Array<number>(SLOTS) };
    let centre = -1;
    model.pieces.forEach((p, id) => {
      const kind = shapeKind(p.shape);
      if (kind === 'hidden' || model.node(model.home[id]).sides[f] !== INSIDE || !p.colors.length) return;
      if (kind === 'centre') {
        centre = id;
        return;
      }
      if ((kind === 'kite' || kind === 'sliver') && p.face !== f) return;
      const m = model.rotationIn(model.home[id], f);
      const c = SHAPES[p.shape].seed;
      const at = (i: number) => m[3 * i] * c[0] + m[3 * i + 1] * c[1] + m[3 * i + 2] * c[2];
      const slot = ((Math.atan2(at(0), at(2)) / (Math.PI / 5)) % SLOTS + SLOTS) % SLOTS;
      if (kind === 'kite') ring.kite[Math.floor(slot)] = id;
      else ring[kind === 'sliver' ? 'petal' : 'rim'][Math.round(slot) % SLOTS] = id;
    });
    const join = (a: number, b: number) => {
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (seen.has(key)) return;
      seen.add(key);
      const name = (id: number) => {
        const k = shapeKind(model.pieces[id].shape);
        return k === 'sliver' ? 'petal' : k;
      };
      out.push({ a, b, kind: [name(a), name(b)].sort().join('-'), between: relative(model.rotationIn(model.home[a], f), model.rotationIn(model.home[b], f)) });
    };
    for (let s = 0; s < SLOTS; s++) {
      const next = (s + 1) % SLOTS;
      join(centre, ring.petal[s]);
      join(ring.petal[s], ring.kite[s]);
      join(ring.kite[s], ring.petal[next]);
      join(ring.rim[s], ring.kite[s]);
      join(ring.kite[s], ring.rim[next]);
      join(ring.rim[s], ring.rim[next]);
    }
  });
  cache.set(model, out);
  return out;
}

export function together(state: SunState, p: Pair): boolean {
  const { model } = state;
  const [a, b] = [state.place(p.a), state.place(p.b)];
  const [na, nb] = [model.node(a), model.node(b)];
  const f = na.sides.findIndex((s, i) => s === INSIDE && nb.sides[i] === INSIDE);
  if (f < 0) return false;
  const now = relative(model.rotationIn(a, f), model.rotationIn(b, f));
  return now.every((v, i) => Math.abs(v - p.between[i]) < 1e-4);
}

/** How unmixed a position is, for the scramble to bring down: the pairs still together, an edge-kite pair counted `edgeKite` times. */
export function worth(state: SunState, edgeKite: number): number {
  let sum = 0;
  for (const p of touchingPairs(state.model)) if (together(state, p)) sum += p.kind === 'edge-kite' ? edgeKite : 1;
  return sum;
}

/** The block each sticker piece is in: equal numbers are one block. */
export function blockLabels(state: SunState): number[] {
  const parent = state.model.pieces.map((_, i) => i);
  const root = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (const p of touchingPairs(state.model)) if (together(state, p)) parent[root(p.a)] = root(p.b);
  return state.model.pieces.flatMap((p, i) => (p.colors.length ? [root(i)] : []));
}

export interface Mixing {
  /** Share of the pieces in the largest block. */
  readonly largestBlock: number;
  /** For each kind of pair, the share still together. */
  readonly together: Readonly<Record<string, number>>;
  /** Fewest stickers that are not the face's colour, among the 30 or so lying flush with each face. */
  readonly calmestFace: number;
  /** Share of each kind's pieces with a sticker out of place. */
  readonly displaced: Readonly<Record<string, number>>;
  readonly freeFaces: number;
  /** Edges that still have all four kites of the solved puzzle beside them. */
  readonly wholeEdges: number;
}

export function measure(state: SunState): Mixing {
  const { model } = state;
  const labels = blockLabels(state);
  const sizes = new Map<number, number>();
  for (const l of labels) sizes.set(l, (sizes.get(l) ?? 0) + 1);
  const kinds: Record<string, [number, number]> = {};
  const count = (k: string, hit: boolean) => {
    const row = (kinds[k] ??= [0, 0]);
    row[0] += hit ? 1 : 0;
    row[1]++;
  };
  const kites = new Map<number, number>();
  for (const p of touchingPairs(model)) {
    const joined = together(state, p);
    count(p.kind, joined);
    if (p.kind !== 'edge-kite') continue;
    const edge = shapeKind(model.pieces[p.a].shape) === 'edge' ? p.a : p.b;
    kites.set(edge, (kites.get(edge) ?? 0) + (joined ? 1 : 0));
  }
  const share = (r: Record<string, [number, number]>) => Object.fromEntries(Object.entries(r).map(([k, [n, all]]) => [k, n / all]));
  const pairs = share(kinds);
  const off: Record<string, [number, number]> = {};
  // stickers of each colour that have left their place
  const lost = model.geometry.faces.map(() => 0);
  model.pieces.forEach((p, id) => {
    const kind = shapeKind(p.shape);
    if (kind === 'hidden' || kind === 'centre') return;
    const right = state.stickersRight(id);
    right.forEach((ok, i) => {
      if (!ok) lost[p.colors[i]]++;
    });
    const row = (off[SHAPES[p.shape].name] ??= [0, 0]);
    row[0] += right.every((x) => x) ? 0 : 1;
    row[1]++;
  });
  return {
    largestBlock: Math.max(...sizes.values()) / labels.length,
    together: pairs,
    calmestFace: Math.min(...lost),
    displaced: share(off),
    freeFaces: state.freeFaces().length,
    wholeEdges: [...kites.values()].filter((n) => n === 4).length,
  };
}
