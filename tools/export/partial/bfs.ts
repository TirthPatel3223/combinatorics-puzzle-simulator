/**
 * Breadth-first search over the colour-blind shapes of a puzzle whose moves are legal only in some states.
 *
 * Nothing here knows about a particular puzzle: an adapter supplies the home state, the shape key of a
 * state (its occupied placements, sorted), every legal fixed move of a state with the state it leads to
 * (resolved by the puzzle's own engine), and whether the exact reverse of a move is legal where it led.
 *
 * Shapes get ids in the order they are first reached, so shape 0 is home and every parent comes before
 * its child. Each shape is expanded from one representative state: the state of its first arrival.
 *
 * Checks made on the way (findings, not assumptions):
 *   - reverse (review item R1): for every edge u --m--> v the inverse of m must be legal at v. If no token
 *     gives it there but the exact reverse turn is clear, an `undo` edge is added; if even that is
 *     blocked, the edge is a violation of reversibility;
 *   - colour-blindness (R2): a state that reaches an already-known shape by another edge (a second
 *     representative) is expanded too, and its legal moves and their targets must be the same as the
 *     shape's own.
 */

export interface Successor<S> {
  readonly move: number;
  readonly next: S;
}

export interface ShapeAdapter<S, T extends Successor<S>> {
  /** Entries of a shape key. */
  readonly keyLength: number;
  /** Int32 entries of a packed state. */
  readonly packLength: number;
  home(): S;
  key(state: S, out: Int32Array): void;
  /** Every legal fixed move of a state, each once, with the state it leads to. */
  expand(state: S): T[];
  /** At the state `succ` led to, is the inverse of its move legal as a token, only as the exact reverse, or not at all? */
  reverse(next: S, succ: T): 'token' | 'undo' | 'blocked';
  inverse(move: number): number;
  pack(state: S, out: Int32Array, offset: number): void;
  unpack(buf: Int32Array, offset: number): S;
  /** Apply a move (used to rebuild a state from its tree path, for examples). */
  apply(state: S, move: number): S;
  describe(move: number): string;
  memo(): Record<string, number>;
}

export interface BfsOptions {
  maxShapes: number;
  maxHours: number;
  maxRssGb: number;
  /** Fraction of non-tree arrivals that are re-expanded and compared (1 = every one). */
  arrivalCheck: number;
  log: (msg: string) => void;
}

export interface DepthRow {
  depth: number;
  shapes: number;
  total: number;
  seconds: number;
  rss_gb: number;
}

export interface BfsResult {
  complete: boolean;
  reason: string;
  shapes: number;
  depths: DepthRow[];
  parent: Int32Array;
  parentMove: Int32Array;
  edgePtr: Float64Array;
  edgeMove: Int32Array;
  edgeTarget: Int32Array;
  edgeKind: Uint8Array;
  counts: Record<string, number>;
  findings: Record<string, { count: number; examples: unknown[] }>;
  seconds: number;
  /** The shape keys, flat (shapes x keyLength), in shape order. */
  keys: Int32Array;
}

/** A growable typed array. */
class Grow<A extends Int32Array | Uint32Array | Uint8Array> {
  data: A;
  length = 0;
  constructor(private readonly make: (n: number) => A, capacity = 1024) {
    this.data = make(capacity);
  }
  push(v: number): void {
    if (this.length === this.data.length) this.reserve(this.length + 1);
    this.data[this.length++] = v;
  }
  reserve(n: number): void {
    if (n <= this.data.length) return;
    const b = this.make(Math.max(n, Math.ceil(this.data.length * 1.5)));
    b.set(this.data.subarray(0, this.length));
    this.data = b;
  }
  view(): A {
    return this.data.subarray(0, this.length) as A;
  }
}

const H1 = 0x811c9dc5;
const H2 = 0x01000193;

export function hashKey(key: Int32Array, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key[i];
    h = Math.imul(h, 0x01000193);
    h ^= h >>> 15;
  }
  return h >>> 0;
}

/** Open-addressing index from shape keys to shape ids; keys are kept in one flat Int32 store. */
export class ShapeIndex {
  keys: Int32Array;
  hashes: Uint32Array;
  table: Int32Array;
  count = 0;
  private mask: number;
  constructor(private readonly width: number, capacity = 1 << 16) {
    this.keys = new Int32Array(capacity * width);
    this.hashes = new Uint32Array(capacity);
    this.table = new Int32Array(capacity * 2).fill(-1);
    this.mask = capacity * 2 - 1;
  }
  private same(id: number, key: Int32Array): boolean {
    const o = id * this.width;
    for (let i = 0; i < this.width; i++) if (this.keys[o + i] !== key[i]) return false;
    return true;
  }
  find(key: Int32Array, h: number): number {
    for (let slot = h & this.mask; ; slot = (slot + 1) & this.mask) {
      const id = this.table[slot];
      if (id < 0) return -1;
      if (this.hashes[id] === h && this.same(id, key)) return id;
    }
  }
  add(key: Int32Array, h: number): number {
    if ((this.count + 1) * this.width > this.keys.length) {
      const k = new Int32Array(Math.ceil(this.keys.length * 1.5 / this.width) * this.width);
      k.set(this.keys);
      this.keys = k;
      const hs = new Uint32Array(this.keys.length / this.width);
      hs.set(this.hashes);
      this.hashes = hs;
    }
    if ((this.count + 1) * 2 > this.table.length) this.rehash(this.table.length * 2);
    const id = this.count++;
    this.keys.set(key, id * this.width);
    this.hashes[id] = h;
    let slot = h & this.mask;
    while (this.table[slot] >= 0) slot = (slot + 1) & this.mask;
    this.table[slot] = id;
    return id;
  }
  private rehash(size: number): void {
    this.table = new Int32Array(size).fill(-1);
    this.mask = size - 1;
    for (let id = 0; id < this.count; id++) {
      let slot = this.hashes[id] & this.mask;
      while (this.table[slot] >= 0) slot = (slot + 1) & this.mask;
      this.table[slot] = id;
    }
  }
  bytes(): number {
    return this.keys.byteLength + this.hashes.byteLength + this.table.byteLength;
  }
}

function finding(): { count: number; examples: unknown[] } {
  return { count: 0, examples: [] };
}

/** Breadth-first search from the home shape. */
export function searchShapes<S, T extends Successor<S>>(ad: ShapeAdapter<S, T>, opt: BfsOptions): BfsResult {
  const t0 = performance.now();
  const width = ad.keyLength;
  const index = new ShapeIndex(width);
  const parent = new Grow((n) => new Int32Array(n));
  const parentMove = new Grow((n) => new Int32Array(n));
  const depthOf = new Grow((n) => new Int32Array(n));
  // token edges, grouped by source (shapes are expanded in id order)
  const tokPtr = new Grow((n) => new Int32Array(n));
  const tokMove = new Grow((n) => new Int32Array(n));
  const tokTarget = new Grow((n) => new Int32Array(n));
  // undo edges (R1), from the far end of a token edge back to its source
  const undoSrc = new Grow((n) => new Int32Array(n));
  const undoMove = new Grow((n) => new Int32Array(n));
  const undoTarget = new Grow((n) => new Int32Array(n));
  // arrival signatures (R2)
  const sigA = new Grow((n) => new Uint32Array(n));
  const sigB = new Grow((n) => new Uint32Array(n));
  const pendV = new Grow((n) => new Int32Array(n));
  const pendU = new Grow((n) => new Int32Array(n));
  const pendM = new Grow((n) => new Int32Array(n));
  const pendA = new Grow((n) => new Uint32Array(n));
  const pendB = new Grow((n) => new Uint32Array(n));

  const findings = {
    blocked_reverse: finding(),
    arrival_mismatch: finding(),
    undo_superseded: finding(),
  };
  const counts = { token_edges: 0, undo_edges: 0, arrivals_checked: 0, arrivals_skipped: 0, dead_ends: 0 };

  const key = new Int32Array(width);
  const scratchKey = new Int32Array(width);
  const home = ad.home();
  ad.key(home, key);
  index.add(key, hashKey(key, H1));
  parent.push(-1);
  parentMove.push(-1);
  depthOf.push(0);

  const P = ad.packLength;
  let frontier = new Int32Array(P);
  ad.pack(home, frontier, 0);
  let frontierLo = 0;
  let frontierN = 1;
  const depths: DepthRow[] = [{ depth: 0, shapes: 1, total: 1, seconds: 0, rss_gb: rss() }];
  let complete = true;
  let reason = 'every reachable shape was expanded';
  let depth = 0;
  let lastLog = performance.now();

  /** Signature of an expansion: its moves and the hashes of their target keys, order-independent. */
  const signature = (succ: readonly T[]): [number, number] => {
    const parts: number[] = [];
    for (const s of succ) {
      ad.key(s.next, scratchKey);
      parts.push(s.move * 0x9e3779b1 + hashKey(scratchKey, H2));
    }
    parts.sort((x, y) => x - y);
    let a = H1;
    let b = 0x12345678;
    for (const p of parts) {
      a = Math.imul(a ^ (p >>> 0), H2) >>> 0;
      b = Math.imul(b ^ ((p / 4294967296) >>> 0) ^ (p >>> 0), 0x5bd1e995) >>> 0;
      b ^= b >>> 13;
    }
    return [a >>> 0, (b ^ succ.length) >>> 0];
  };
  const sample = (u: number, m: number): boolean => {
    if (opt.arrivalCheck >= 1) return true;
    if (opt.arrivalCheck <= 0) return false;
    return ((Math.imul(u ^ (m << 20), 0x9e3779b1) >>> 0) / 4294967296) < opt.arrivalCheck;
  };

  try {
  outer: while (frontierN > 0) {
    depth++;
    let next = new Int32Array(Math.max(P, frontierN * P));
    let nextN = 0;
    const nextLo = index.count;
    for (let f = 0; f < frontierN; f++) {
      const u = frontierLo + f;
      const rep = ad.unpack(frontier, f * P);
      tokPtr.push(tokMove.length);
      const succ = ad.expand(rep);
      if (succ.length <= 1) counts.dead_ends++;
      const [ua, ub] = signature(succ);
      sigA.push(ua);
      sigB.push(ub);
      for (const s of succ) {
        ad.key(s.next, key);
        const h = hashKey(key, H1);
        let v = index.find(key, h);
        if (v < 0) {
          if (index.count >= opt.maxShapes) {
            complete = false;
            reason = `more than ${opt.maxShapes} shapes (MAX_SHAPES)`;
            break outer;
          }
          v = index.add(key, h);
          parent.push(u);
          parentMove.push(s.move);
          depthOf.push(depth);
          if ((nextN + 1) * P > next.length) {
            const b = new Int32Array(Math.ceil(next.length * 1.5 / P + 1) * P);
            b.set(next);
            next = b;
          }
          ad.pack(s.next, next, nextN * P);
          nextN++;
        } else if (sample(u, s.move)) {
          // a second representative of a known shape: its expansion must match the shape's own
          counts.arrivals_checked++;
          const [xa, xb] = signature(ad.expand(s.next));
          if (v < sigA.length) {
            if (sigA.data[v] !== xa || sigB.data[v] !== xb) {
              findings.arrival_mismatch.count++;
              if (findings.arrival_mismatch.examples.length < 10) findings.arrival_mismatch.examples.push({ from: u, move: ad.describe(s.move), shape: v });
            }
          } else {
            pendV.push(v);
            pendU.push(u);
            pendM.push(s.move);
            pendA.push(xa);
            pendB.push(xb);
          }
        } else counts.arrivals_skipped++;
        tokMove.push(s.move);
        tokTarget.push(v);
        counts.token_edges++;
        // R1: the reverse of this edge, seen from where it leads
        const r = ad.reverse(s.next, s);
        if (r === 'undo') {
          undoSrc.push(v);
          undoMove.push(ad.inverse(s.move));
          undoTarget.push(u);
        } else if (r === 'blocked') {
          findings.blocked_reverse.count++;
          if (findings.blocked_reverse.examples.length < 20) findings.blocked_reverse.examples.push({ from: u, move: ad.describe(s.move), to: v });
        }
      }
      const now = performance.now();
      const hours = (now - t0) / 3.6e6;
      if (hours > opt.maxHours) {
        complete = false;
        reason = `over ${opt.maxHours} h (MAX_HOURS)`;
        break outer;
      }
      if ((f & 1023) === 0 && rss() > opt.maxRssGb) {
        complete = false;
        reason = `memory in use over ${opt.maxRssGb} GB (MAX_RSS_GB)`;
        break outer;
      }
      if (now - lastLog > 60_000) {
        lastLog = now;
        opt.log(`  depth ${depth}: ${f + 1}/${frontierN} expanded, ${index.count} shapes, ${((now - t0) / 1000).toFixed(0)} s, ${rss().toFixed(2)} GB, ${JSON.stringify(ad.memo())}`);
      }
    }
    // pending arrival checks whose shape has now been expanded
    flushPending(sigA.length);
    const row: DepthRow = { depth, shapes: nextN, total: index.count, seconds: (performance.now() - t0) / 1000, rss_gb: rss() };
    if (nextN) depths.push(row);
    opt.log(`depth ${depth}: ${nextN} new shapes, ${index.count} in all (${row.seconds.toFixed(0)} s, ${row.rss_gb.toFixed(2)} GB) ${JSON.stringify(ad.memo())}`);
    frontier = next;
    frontierLo = nextLo;
    frontierN = nextN;
  }
  } catch (err) {
    // keep the growth curve: the caller writes it out with the error as the reason
    complete = false;
    reason = `error at depth ${depth}: ${err instanceof Error ? err.message : String(err)}`;
    opt.log(reason);
  }
  tokPtr.push(tokMove.length);

  function flushPending(expanded: number): void {
    let w = 0;
    for (let k = 0; k < pendV.length; k++) {
      const v = pendV.data[k];
      if (v < expanded) {
        if (sigA.data[v] !== pendA.data[k] || sigB.data[v] !== pendB.data[k]) {
          findings.arrival_mismatch.count++;
          if (findings.arrival_mismatch.examples.length < 10) findings.arrival_mismatch.examples.push({ from: pendU.data[k], move: ad.describe(pendM.data[k]), shape: v });
        }
        continue;
      }
      pendV.data[w] = v;
      pendU.data[w] = pendU.data[k];
      pendM.data[w] = pendM.data[k];
      pendA.data[w] = pendA.data[k];
      pendB.data[w] = pendB.data[k];
      w++;
    }
    pendV.length = pendU.length = pendM.length = pendA.length = pendB.length = w;
  }

  const shapes = index.count;
  const expandedAll = complete;
  // edges: the token edges of each shape, then its undo edges (dropping any the shape already has as a token)
  const undoCount = new Int32Array(shapes + 1);
  for (let k = 0; k < undoSrc.length; k++) undoCount[undoSrc.data[k] + 1]++;
  for (let s = 0; s < shapes; s++) undoCount[s + 1] += undoCount[s];
  const undoOrder = new Int32Array(undoSrc.length);
  const fill = undoCount.slice();
  for (let k = 0; k < undoSrc.length; k++) undoOrder[fill[undoSrc.data[k]]++] = k;
  const edgePtr = new Float64Array(shapes + 1);
  const edgeMove = new Grow((n) => new Int32Array(n), tokMove.length + undoSrc.length + 1);
  const edgeTarget = new Grow((n) => new Int32Array(n), tokMove.length + undoSrc.length + 1);
  const edgeKind = new Grow((n) => new Uint8Array(n), tokMove.length + undoSrc.length + 1);
  const expandedShapes = tokPtr.length - 1;
  for (let s = 0; s < shapes; s++) {
    edgePtr[s] = edgeMove.length;
    const lo = s < expandedShapes ? tokPtr.data[s] : 0;
    const hi = s < expandedShapes ? tokPtr.data[s + 1] : 0;
    const has = new Set<number>();
    for (let k = lo; k < hi; k++) {
      edgeMove.push(tokMove.data[k]);
      edgeTarget.push(tokTarget.data[k]);
      edgeKind.push(0);
      has.add(tokMove.data[k]);
    }
    for (let q = undoCount[s]; q < undoCount[s + 1]; q++) {
      const k = undoOrder[q];
      const m = undoMove.data[k];
      if (has.has(m)) {
        findings.undo_superseded.count++;
        if (findings.undo_superseded.examples.length < 10) findings.undo_superseded.examples.push({ shape: s, move: ad.describe(m) });
        continue;
      }
      has.add(m);
      edgeMove.push(m);
      edgeTarget.push(undoTarget.data[k]);
      edgeKind.push(1);
      counts.undo_edges++;
    }
  }
  edgePtr[shapes] = edgeMove.length;
  if (pendV.length && expandedAll) throw new Error('arrival checks left pending after the search');
  return {
    complete,
    reason,
    shapes,
    depths,
    parent: parent.view(),
    parentMove: parentMove.view(),
    edgePtr,
    edgeMove: edgeMove.view(),
    edgeTarget: edgeTarget.view(),
    edgeKind: edgeKind.view(),
    counts: { ...counts, index_bytes: index.bytes() },
    findings,
    seconds: (performance.now() - t0) / 1000,
    keys: index.keys.subarray(0, shapes * width),
  };
}

/**
 * Memory in use, in GB, for the budget: the larger of the resident set and what V8 holds (its heap plus
 * external memory, which includes every typed array). On Windows the resident set is the working set,
 * which the system trims under memory pressure, so it alone can stay far below what a process has committed.
 */
export function rss(): number {
  const m = process.memoryUsage();
  return Math.max(m.rss, m.heapTotal + m.external) / 2 ** 30;
}

/** A state rebuilt from the tree path of a shape (for examples). */
export function treeState<S>(ad: ShapeAdapter<S, Successor<S>>, parent: Int32Array, parentMove: Int32Array, shape: number): S {
  const path: number[] = [];
  for (let s = shape; s > 0; s = parent[s]) path.push(parentMove[s]);
  let st = ad.home();
  for (let k = path.length - 1; k >= 0; k--) st = ad.apply(st, path[k]);
  return st;
}
