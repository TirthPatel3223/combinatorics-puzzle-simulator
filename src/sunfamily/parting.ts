/**
 * The first part of the scramble: a search for turns that part the neighbours of the solved puzzle.
 *
 * At each step all short algorithms X Y, X Y X' and X Y X' Y' of two neighbouring faces are tried in
 * which the cut of Y runs between two pieces still together, and the one is played that gains most per
 * turn. What counts is chiefly the kites beside each edge, the pairs hardest to part: the cut runs
 * between them only while the kite's sticker lies flush with a face that can turn. Turns that ignore this
 * soon carry most edges off with two kites stuck to their folded side (47% of the pairs stayed together),
 * so a pair that is stuck costs extra, and the edges are parted before they leave.
 *
 * To be fast it keeps only the sticker pieces and one bit per face for each place.
 */

import { placesTogether, touchingPairs } from './mixing';
import { shapeKind } from './pieces';
import { type Model, type Move, ACROSS, INSIDE, SunState, invertMove } from './state';

export interface PartingOptions {
  /** Stop at this many turns. */
  readonly partingTurns: number;
  /** Cost of a stuck edge-kite pair on top of 1 for being together. */
  readonly stuck: number;
  /** Cost of any other pair still together. */
  readonly others: number;
  /** Share of the first turns tried at each step. */
  readonly tries: number;
  /** An algorithm is only used if this many faces can turn after it. */
  readonly openFaces: number;
  /** Independent searches, of which the best is kept. */
  readonly runs: number;
}

const STEPS = [1, -1, 2, -2, 3, -3, 4, -4, 5];

export function partNeighbours(model: Model, rand: () => number, o: PartingOptions): Move[] {
  const { faces } = model.geometry;
  const bits = (test: (node: number, face: number) => boolean) => {
    const memo: number[] = [];
    return (node: number) => (memo[node] ??= faces.reduce((m, _, f) => m | (test(node, f) ? 1 << f : 0), 0));
  };
  const holds = bits((n, f) => model.node(n).sides[f] === INSIDE);
  const across = bits((n, f) => model.node(n).sides[f] === ACROSS);
  const flush = bits((n, f) => model.node(n).sides[f] === INSIDE && model.rotationIn(n, f)[4] > 0.9999);

  const ids = model.pieces.flatMap((p, i) => (p.colors.length ? [i] : []));
  const index = new Map(ids.map((id, i) => [id, i]));
  // the edge-kite pairs first
  const all = touchingPairs(model);
  const pairs = [...all.filter((p) => p.kind === 'edge-kite'), ...all.filter((p) => p.kind !== 'edge-kite')];
  const edgeKites = pairs.filter((p) => p.kind === 'edge-kite').length;
  const A = Int32Array.from(pairs, (p) => index.get(p.a)!);
  const B = Int32Array.from(pairs, (p) => index.get(p.b)!);
  const kite = Int32Array.from({ length: edgeKites }, (_, i) => (shapeKind(model.pieces[pairs[i].a].shape) === 'kite' ? A[i] : B[i]));

  /** Buffers, filled again for every turn tried. */
  interface Position {
    /** Place of each sticker piece, the faces that hold it, and those whose cut it lies across. */
    readonly at: Int32Array;
    readonly held: Int32Array;
    readonly over: Int32Array;
    readonly joined: Uint8Array;
    /** How many of the pairs other than edge-kite are together. */
    others: number;
    /** Faces that cannot turn. */
    blocked: number;
  }
  const blank = (): Position => ({
    at: new Int32Array(ids.length),
    held: new Int32Array(ids.length),
    over: new Int32Array(ids.length),
    joined: new Uint8Array(pairs.length),
    others: 0,
    blocked: 0,
  });
  const copy = (from: Position, to: Position): void => {
    to.at.set(from.at);
    to.held.set(from.held);
    to.over.set(from.over);
    to.joined.set(from.joined);
    to.others = from.others;
    to.blocked = from.blocked;
  };

  /** What a turn of a face moves in a position, and the pairs its cut runs between: the same for every angle. */
  interface Layer {
    readonly moving: Int32Array;
    count: number;
    readonly cut: Int32Array;
    cuts: number;
    /** The cut runs between an edge and a kite that are together. */
    useful: boolean;
    /** Faces blocked by the pieces that stay. */
    blocked: number;
  }
  const layerBlank = (): Layer => ({ moving: new Int32Array(ids.length), count: 0, cut: new Int32Array(pairs.length), cuts: 0, useful: false, blocked: 0 });
  const readLayer = (p: Position, face: number, l: Layer): void => {
    const { held, over, joined } = p;
    l.count = l.cuts = l.blocked = 0;
    l.useful = false;
    for (let i = 0; i < held.length; i++) {
      if ((held[i] >> face) & 1) l.moving[l.count++] = i;
      else l.blocked |= over[i];
    }
    for (let i = 0; i < joined.length; i++) {
      if (!(((held[A[i]] ^ held[B[i]]) >> face) & 1)) continue;
      l.cut[l.cuts++] = i;
      if (i < edgeKites && joined[i]) l.useful = true;
    }
  };
  /**
   * `to` becomes `from` after the turn. A pair that the cut runs between parts; it is together again only
   * if both pieces are back where they are in one of `earlier`. (Pieces that meet by accident are found by
   * `exact`, once the algorithm has been chosen.)
   */
  const turn = (from: Position, to: Position, l: Layer, face: number, k: number, earlier: readonly Position[]): void => {
    copy(from, to);
    const { at, held, over, joined } = to;
    let blocked = l.blocked;
    for (let n = 0; n < l.count; n++) {
      const i = l.moving[n];
      const place = model.turned(at[i], face, k);
      at[i] = place;
      held[i] = holds(place);
      blocked |= over[i] = across(place);
    }
    to.blocked = blocked;
    for (let n = 0; n < l.cuts; n++) {
      const i = l.cut[n];
      let now = 0;
      for (const e of earlier) if (e.at[A[i]] === at[A[i]] && e.at[B[i]] === at[B[i]]) now = e.joined[i];
      if (i >= edgeKites) to.others += now - joined[i];
      joined[i] = now;
    }
  };
  const exact = (p: Position): void => {
    p.others = 0;
    for (let i = 0; i < pairs.length; i++) {
      p.joined[i] = placesTogether(model, p.at[A[i]], p.at[B[i]], pairs[i]) ? 1 : 0;
      if (i >= edgeKites) p.others += p.joined[i];
    }
  };
  const cost = (p: Position): number => {
    let sum = p.others * o.others;
    for (let i = 0; i < edgeKites; i++) if (p.joined[i]) sum += flush(p.at[kite[i]]) & ~p.blocked ? 1 : 1 + o.stuck;
    return sum;
  };
  const free = (p: Position): number => {
    let n = faces.length;
    for (let m = p.blocked; m; m &= m - 1) n--;
    return n;
  };

  const start = SunState.solved(model);
  const solved = blank();
  ids.forEach((id, i) => {
    solved.at[i] = start.place(id);
    solved.held[i] = holds(solved.at[i]);
    solved.over[i] = across(solved.at[i]);
    solved.blocked |= solved.over[i];
  });
  exact(solved);
  const [now, p1, p2, p3, p4, best] = Array.from({ length: 6 }, blank);
  const [ofX, ofY, backX, backY] = Array.from({ length: 4 }, layerBlank);

  const runs = Array.from({ length: o.runs }, run);
  return runs.reduce((a, b) => (b.cost < a.cost ? b : a)).moves;

  function run(): { readonly moves: Move[]; readonly cost: number } {
    copy(solved, now);
    const out: Move[] = [];
    let last = -1;
    /** No algorithm cuts a pair: any will do, with some chance in the choice. */
    let stray = false;
    /** Lowered while nothing is found, so that a search never hangs on a position. */
    let open = o.openFaces;
    while (out.length < o.partingTurns && open > 0) {
      const before = cost(now);
      let found: Move[] | null = null;
      let rank = Infinity;
      const offer = (to: Position, x: Move, y: Move, length: number) => {
        if (free(to) < open) return;
        const r = (cost(to) - before) / length + (stray ? 0.3 : 0.02) * rand();
        if (r >= rank) return;
        rank = r;
        found = [x, y, invertMove(x), invertMove(y)].slice(0, length);
        copy(to, best);
      };
      for (let f = 0; f < faces.length; f++) {
        if (f === last || (now.blocked >> f) & 1) continue;
        readLayer(now, f, ofX);
        for (const k of STEPS) {
          if (rand() > o.tries) continue;
          const x: Move = { face: f, k };
          turn(now, p1, ofX, f, k, []);
          for (const { face: g } of faces[f].neighbours) {
            if ((p1.blocked >> g) & 1) continue;
            readLayer(p1, g, ofY);
            if (!ofY.useful && !stray) continue;
            for (const k2 of STEPS) {
              if (stray && rand() > o.tries) continue;
              const y: Move = { face: g, k: k2 };
              turn(p1, p2, ofY, g, k2, []);
              offer(p2, x, y, 2);
              if ((p2.blocked >> f) & 1) continue;
              readLayer(p2, f, backX);
              turn(p2, p3, backX, f, -k, [now]);
              offer(p3, x, y, 3);
              if ((p3.blocked >> g) & 1) continue;
              readLayer(p3, g, backY);
              turn(p3, p4, backY, g, -k2, [now, p1]);
              offer(p4, x, y, 4);
            }
          }
        }
      }
      if (!found) {
        if (stray) open--;
        stray = true;
        last = -1;
        continue;
      }
      stray = false;
      open = o.openFaces;
      out.push(...(found as Move[]));
      copy(best, now);
      exact(now);
      last = out[out.length - 1].face;
    }
    return { moves: out, cost: cost(now) };
  }
}
