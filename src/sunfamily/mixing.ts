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
  /** Equal for pairs with the same `between`. */
  readonly sort: number;
}

const relative = (a: Mat3, b: Mat3): Mat3 => mat3Mul(mat3Transpose(a), b);
const cache = new WeakMap<Model, readonly Pair[]>();

/** Every two sticker pieces that share a groove on some face of the solved puzzle. */
export function touchingPairs(model: Model): readonly Pair[] {
  const done = cache.get(model);
  if (done) return done;
  const out: Pair[] = [];
  const seen = new Set<string>();
  const sorts = new Map<string, number>();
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
      const between = relative(model.rotationIn(model.home[a], f), model.rotationIn(model.home[b], f));
      const look = between.map((v) => Math.round(v * 1e4) + 0).join(',');
      if (!sorts.has(look)) sorts.set(look, sorts.size);
      out.push({ a, b, kind: [name(a), name(b)].sort().join('-'), between, sort: sorts.get(look)! });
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

/** Answers of `sitTogether`, by model: the same places come up again and again. */
const known = new WeakMap<Model, Map<number, boolean>[]>();

export const together = (state: SunState, p: Pair): boolean => placesTogether(state.model, state.place(p.a), state.place(p.b), p);

/** Do pieces in the places `a` and `b` sit together like the pair? */
export function placesTogether(model: Model, a: number, b: number, p: Pair): boolean {
  let memo = known.get(model);
  if (!memo) known.set(model, (memo = []));
  const map = (memo[p.sort] ??= new Map<number, boolean>());
  // small keys are much faster than large ones
  const key = a * 65536 + b;
  let answer = map.get(key);
  if (answer === undefined) map.set(key, (answer = sitTogether(model, a, b, p.between)));
  return answer;
}

function sitTogether(model: Model, a: number, b: number, between: Mat3): boolean {
  const [na, nb] = [model.node(a), model.node(b)];
  const f = na.sides.findIndex((s, i) => s === INSIDE && nb.sides[i] === INSIDE);
  if (f < 0) return false;
  const now = relative(model.rotationIn(a, f), model.rotationIn(b, f));
  return now.every((v, i) => Math.abs(v - between[i]) < 1e-4);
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
