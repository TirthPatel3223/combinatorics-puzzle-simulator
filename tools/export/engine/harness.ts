/**
 * Generic engine exporter: any puzzle app, seen through an EngineAdapter (adapter.ts), written as puzzle-engine/1
 * for the solving pipeline (Cube_Solving_Pipeline, core/engine_io.py), which verifies it and builds the solver.
 *
 * What it computes, using nothing but the adapter (so nothing here knows a particular puzzle):
 *   - positions: every sticker frame (centre, normal, optional tangent) seen in any reachable shape, matched by
 *     rounding to `decimals` places;
 *   - shapes: the colour-blind state of the puzzle, i.e. which positions are occupied. Breadth-first from solved,
 *     each shape expanded once from a representative state (its first arrival), every token tried with the engine;
 *   - moves: a token played in one shape is a map from the positions before to the positions after. Maps of one
 *     token that agree wherever they overlap are one move (a fixed permutation of positions); a token whose turn
 *     differs between shapes (a jumbling stop at another angle) becomes several moves with that token. Every move
 *     has an inverse move (the reverse map), and every edge s --m--> t gets its reverse t --m'--> s (kind 1, "undo",
 *     unless the inverse token itself was seen to do it: kind 0). A puzzle whose turns are never blocked has one shape;
 *   - checks (findings, not assumptions): sticker keys stable, colour-blindness of legality (second arrivals at a
 *     known shape re-expanded and compared), no two frames that nearly coincide (floating-point drift), random
 *     check walks played on the unmodified engine with their final colours, which the pipeline replays.
 *
 * Output folder: header.json and images.i32 (moves x positions: where the content of each position goes),
 * parent.i32, parent_move.i32, edge_ptr.f64, edge_move.i32, edge_target.i32, edge_kind.u8.
 */
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { EngineAdapter, StickerFrame } from './adapter';

export const FORMAT = 'puzzle-engine/1';

export interface HarnessOptions {
  readonly out: string;
  readonly maxShapes: number;
  readonly maxSeconds: number;
  readonly arrivalChecks: number;
  readonly checkWalks: number;
  readonly walkLength: number;
  readonly seed: number;
  readonly log: (msg: string) => void;
  /**
   * Before the breadth-first search, follow one long random walk and try every token in each state of it (default on).
   * A puzzle whose turns are never blocked is a permutation group on its positions, and the walk finds all of them in a
   * few thousand states, where the search would need every shape within many turns of home. The first blocked token
   * ends the walk, and the search starts from nothing.
   */
  readonly walkFirst?: boolean;
  /** At most so many states of the walk (default 60000). */
  readonly walkStates?: number;
}

export interface HarnessResult {
  readonly id: string;
  readonly complete: boolean;
  readonly reason: string;
  readonly positions: number;
  readonly moves: number;
  readonly shapes: number;
  readonly edges: number;
  readonly stickers: number;
  readonly seconds: number;
  readonly findings: Record<string, number>;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gitInfo(cwd: string): { commit: string; dirty: boolean } {
  try {
    const commit = execSync('git rev-parse HEAD', { cwd }).toString().trim();
    const dirty = execSync('git status --porcelain -- src', { cwd }).toString().trim() !== '';
    return { commit, dirty };
  } catch {
    return { commit: 'unknown', dirty: true };
  }
}

class Findings {
  counts: Record<string, number> = {};
  examples: Record<string, unknown[]> = {};
  add(kind: string, example?: unknown): void {
    this.counts[kind] = (this.counts[kind] ?? 0) + 1;
    if (example !== undefined) {
      const list = (this.examples[kind] ??= []);
      if (list.length < 5) list.push(example);
    }
  }
}

/** Sticker frames -> position ids, by rounding. */
class Positions {
  readonly ids = new Map<string, number>();
  readonly coarse = new Map<string, string>();
  readonly frames: number[][] = [];
  private readonly scale: number;
  constructor(private readonly decimals: number, private readonly findings: Findings) {
    this.scale = 10 ** decimals;
  }

  private key(v: number[], d: number): string {
    const f = 10 ** d;
    return v.map((x) => {
      const r = Math.round(x * f);
      return r === 0 ? 0 : r; // no -0
    }).join(',');
  }

  /**
   * Two routes to one position differ in the last bits (1e-15). Where the true value lies on a rounding boundary (0.93275
   * at four decimals, which the tiles of a big Megaminx hit) the two would round apart and one position would become
   * two. So a coordinate within a thousandth of a rounding step of a boundary is taken as the first one seen that near
   * it; every other coordinate rounds the same as all its near neighbours and is left alone (this is the fast path).
   */
  private static readonly NEAR = 1e-3;
  private readonly seen = new Map<number, number[]>();
  private snap(x: number): number {
    const tol = Positions.NEAR / this.scale;
    const cell = Math.floor(x / tol);
    for (const c of [cell, cell - 1, cell + 1]) {
      const list = this.seen.get(c);
      if (list) for (const y of list) if (Math.abs(y - x) <= tol) return y;
    }
    const list = this.seen.get(cell);
    if (list) list.push(x);
    else this.seen.set(cell, [x]);
    return x;
  }

  id(s: StickerFrame): number {
    const v = [...s.centre, ...s.normal, ...(s.tangent ?? [0, 0, 0])];
    for (let i = 0; i < v.length; i++) {
      const y = v[i] * this.scale;
      if (Math.abs(y - Math.floor(y) - 0.5) <= Positions.NEAR) v[i] = this.snap(v[i]);
    }
    const k = this.key(v, this.decimals);
    let id = this.ids.get(k);
    if (id === undefined) {
      id = this.frames.length;
      this.ids.set(k, id);
      this.frames.push(v.map((x) => Math.round(x * 1e6) / 1e6));
      const c = this.key(v, this.decimals - 2);
      const other = this.coarse.get(c);
      if (other !== undefined && other !== k) this.findings.add('near_frames', { a: other, b: k });
      else this.coarse.set(c, k);
    }
    return id;
  }
}

interface MoveRec {
  token: string;
  img: Map<number, number>;
  pre: Map<number, number>;
  partner: number;
}

interface Snap {
  pos: Int32Array; // position of every sticker, in the home order of sticker keys
  key: string; // shape key: occupied positions, sorted, as bytes
}

/** A growable Int32 array. */
class Grow {
  data: Int32Array;
  length = 0;
  constructor(capacity: number) {
    this.data = new Int32Array(capacity);
  }
  push(v: number): void {
    if (this.length === this.data.length) {
      const b = new Int32Array(Math.ceil(this.data.length * 1.6) + 16);
      b.set(this.data);
      this.data = b;
    }
    this.data[this.length++] = v;
  }
  view(): Int32Array {
    return this.data.subarray(0, this.length);
  }
}

export function exportEngine<S>(adapter: EngineAdapter<S>, opts: HarnessOptions): HarnessResult {
  const t0 = Date.now();
  const log = opts.log;
  const findings = new Findings();
  let positions = new Positions(adapter.decimals ?? 4, findings);
  const home = adapter.solved();
  const homeStickers = adapter.stickers(home);
  const keyIndex = new Map<string, number>();
  homeStickers.forEach((s, i) => {
    if (keyIndex.has(s.key)) throw new Error(`${adapter.id}: sticker key ${s.key} appears twice`);
    keyIndex.set(s.key, i);
  });
  const W = homeStickers.length;
  const colourOf = Int32Array.from(homeStickers.map((s) => s.colour));
  for (const tok of adapter.tokens) {
    const inv = adapter.inverse[tok];
    if (inv === undefined || !adapter.tokens.includes(inv)) throw new Error(`${adapter.id}: token ${tok} has no inverse token`);
  }

  const snap = (state: S): Snap => {
    const st = adapter.stickers(state);
    if (st.length !== W) throw new Error(`${adapter.id}: ${st.length} stickers in a state, ${W} when solved`);
    const pos = new Int32Array(W);
    pos.fill(-1);
    for (const s of st) {
      const i = keyIndex.get(s.key);
      if (i === undefined) throw new Error(`${adapter.id}: unknown sticker key ${s.key}`);
      if (s.colour !== colourOf[i]) throw new Error(`${adapter.id}: sticker ${s.key} changed colour`);
      pos[i] = positions.id(s);
    }
    const sorted = Int32Array.from(pos).sort();
    for (let i = 1; i < W; i++) if (sorted[i] === sorted[i - 1]) throw new Error(`${adapter.id}: two stickers share a position`);
    return { pos, key: Buffer.from(sorted.buffer).toString('latin1') };
  };

  // -- moves -------------------------------------------------------------------------------------------
  let moves: MoveRec[] = [];
  let byToken = new Map<string, number[]>();
  let observations = 0; // (move, position) pairs seen
  const newMove = (token: string): number => {
    moves.push({ token, img: new Map(), pre: new Map(), partner: -1 });
    const list = byToken.get(token) ?? [];
    list.push(moves.length - 1);
    byToken.set(token, list);
    return moves.length - 1;
  };
  const consistent = (m: MoveRec, a: Int32Array, b: Int32Array): boolean => {
    for (let i = 0; i < a.length; i++) {
      const x = m.img.get(a[i]);
      if (x !== undefined && x !== b[i]) return false;
      const y = m.pre.get(b[i]);
      if (y !== undefined && y !== a[i]) return false;
    }
    return true;
  };
  const merge = (m: MoveRec, a: Int32Array, b: Int32Array): void => {
    for (let i = 0; i < a.length; i++) {
      if (!m.img.has(a[i])) observations += 1;
      m.img.set(a[i], b[i]);
      m.pre.set(b[i], a[i]);
    }
  };
  const lookup = (token: string, a: Int32Array, b: Int32Array): number => {
    for (const m of byToken.get(token) ?? []) {
      if (consistent(moves[m], a, b) && consistent(moves[moves[m].partner], b, a)) return m;
    }
    return -1;
  };
  const observe = (token: string, a: Int32Array, b: Int32Array): number => {
    let m = lookup(token, a, b);
    if (m >= 0) {
      merge(moves[m], a, b);
      merge(moves[moves[m].partner], b, a);
      return m;
    }
    m = newMove(token);
    merge(moves[m], a, b);
    const inv = adapter.inverse[token];
    if (inv === token && consistent(moves[m], b, a)) {
      moves[m].partner = m;
      merge(moves[m], b, a);
    } else {
      const p = newMove(inv);
      moves[m].partner = p;
      moves[p].partner = m;
      merge(moves[p], b, a);
    }
    return m;
  };

  // -- never blocked? one long random walk ----------------------------------------------------------------
  const homeSnap = snap(home);
  const rng = mulberry32(opts.seed);
  const same = (x: Int32Array, y: Int32Array): boolean => x.every((v, i) => v === y[i]);
  let walkGroup = false;
  let walkStates = 0;
  if (opts.walkFirst !== false) {
    const limit = opts.walkStates ?? 60_000;
    let state = home;
    let a = homeSnap;
    let quiet = 0;
    let blocked = '';
    let checks = 0;
    while (walkStates < limit && !blocked) {
      const seenBefore = positions.frames.length;
      const obsBefore = observations;
      const nexts: S[] = [];
      for (const token of adapter.tokens) {
        const nx = adapter.apply(state, token);
        if (nx === null) {
          blocked = token;
          break;
        }
        const b = snap(nx);
        if (checks < 3000) {
          checks += 1;
          if (!same(snap(state).pos, a.pos)) findings.add('apply_mutated_its_input', { walk: walkStates, token });
          const back = adapter.apply(nx, adapter.inverse[token]);
          if (back === null) findings.add('inverse_token_blocked', { walk: walkStates, token });
          else if (!same(snap(back).pos, a.pos)) findings.add('inverse_token_does_not_undo', { walk: walkStates, token });
        }
        observe(token, a.pos, b.pos);
        nexts.push(nx);
      }
      if (blocked) break;
      if (adapter.tokens.some((t) => (byToken.get(t) ?? []).length > 1)) {
        blocked = 'that turns differently in different shapes';
        break;
      }
      walkStates += 1;
      quiet = positions.frames.length > seenBefore || observations > obsBefore ? 0 : quiet + 1;
      // a position is met once in about N / W states: forty times that without anything new is enough
      const need = Math.max(300, Math.ceil((40 * positions.frames.length) / W));
      const full = moves.every((m) => m.img.size === positions.frames.length);
      if (quiet >= need && full) {
        walkGroup = adapter.tokens.every((t) => (byToken.get(t) ?? []).length === 1);
        break;
      }
      if ((Date.now() - t0) / 1000 > opts.maxSeconds) break;
      if (walkStates % 2000 === 0) {
        log(`  ${adapter.id}: walk: ${walkStates} states, ${positions.frames.length} positions, ${moves.length} moves, ` +
            `${observations} of ${moves.length * positions.frames.length} seen (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
      }
      state = nexts[Math.floor(rng() * nexts.length)];
      a = snap(state);
    }
    if (walkGroup) {
      log(`  ${adapter.id}: walk: never blocked in ${walkStates} states, ${positions.frames.length} positions, ` +
          `${moves.length} moves (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    } else {
      log(`  ${adapter.id}: walk: ${blocked ? `a token (${blocked}) is blocked or changes, seen after ${walkStates} states` : `no end after ${walkStates} states`}; ` +
          'searching the shapes instead');
      positions = new Positions(adapter.decimals ?? 4, findings);
      moves = [];
      byToken = new Map();
      observations = 0;
      const again = snap(home);
      homeSnap.pos.set(again.pos);
      homeSnap.key = again.key;
    }
  }

  // -- breadth-first search over shapes ------------------------------------------------------------------
  // Forward edges (the engine made them with a token) are kept in typed arrays in expansion order; the reverse of
  // every edge is added after the search, so no per-edge map is needed (millions of shapes fit).
  const shapeId = new Map<string, number>();
  const parent: number[] = [-1];
  const parentMove: number[] = [-1];
  const fwdS = new Grow(1 << 16);
  const fwdM = new Grow(1 << 16);
  const fwdT = new Grow(1 << 16);
  // colour-blindness check: second arrivals at a shape not yet expanded, and that shape's token edges once it is
  const sampleEdges = new Map<number, Map<string, { m: number; t: number }>>();

  shapeId.set(homeSnap.key, 0);
  let frontier: Array<{ id: number; state: S; snap: Snap }> = walkGroup ? [] : [{ id: 0, state: home, snap: homeSnap }];
  const samples: Array<{ shape: number; state: S }> = [];
  const depths: Array<{ depth: number; shapes: number; total: number; seconds: number }> = [
    { depth: 0, shapes: 1, total: 1, seconds: 0 },
  ];
  let complete = true;
  let everyTokenLegal = true; // in every expanded shape
  let expandedCount = 1; // shapes 0 .. expandedCount-1 were expanded (ids are expanded in order)
  let reason = 'every reachable shape was expanded';
  let depth = 0;
  let selfChecks = 0;
  const SELF_CHECKS = 3000;
  while (frontier.length) {
    const next: typeof frontier = [];
    const firstNext = parent.length; // ids from here on belong to the next level (not expanded yet)
    for (const { id: s, state, snap: a } of frontier) {
      const record = sampleEdges.get(s);
      for (const token of adapter.tokens) {
        const nx = adapter.apply(state, token);
        if (nx === null) {
          everyTokenLegal = false;
          continue;
        }
        const b = snap(nx);
        if (selfChecks < SELF_CHECKS) {
          // the adapter's own contract: apply leaves its input alone, and the inverse token undoes the move
          selfChecks += 1;
          if (!same(snap(state).pos, a.pos)) findings.add('apply_mutated_its_input', { shape: s, token });
          const back = adapter.apply(nx, adapter.inverse[token]);
          if (back === null) findings.add('inverse_token_blocked', { shape: s, token });
          else if (!same(snap(back).pos, a.pos)) findings.add('inverse_token_does_not_undo', { shape: s, token });
        }
        const m = observe(token, a.pos, b.pos);
        let t = shapeId.get(b.key);
        if (t === undefined) {
          t = parent.length;
          shapeId.set(b.key, t);
          parent.push(s);
          parentMove.push(m);
          next.push({ id: t, state: nx, snap: b });
        } else if (t >= firstNext && !sampleEdges.has(t) && samples.length < opts.arrivalChecks && rng() < 0.25) {
          sampleEdges.set(t, new Map());
          samples.push({ shape: t, state: nx });
        }
        fwdS.push(s);
        fwdM.push(m);
        fwdT.push(t);
        if (record) record.set(token, { m, t });
      }
      expandedCount = s + 1;
      if (parent.length > opts.maxShapes) {
        complete = false;
        reason = `more than ${opts.maxShapes} shapes`;
        break;
      }
      if ((Date.now() - t0) / 1000 > opts.maxSeconds) {
        complete = false;
        reason = `more than ${opts.maxSeconds} s`;
        break;
      }
    }
    if (!complete) break;
    depth += 1;
    if (next.length) {
      depths.push({ depth, shapes: next.length, total: parent.length, seconds: (Date.now() - t0) / 1000 });
      log(`  ${adapter.id}: depth ${depth}: ${next.length} new shapes, ${parent.length} in all, ${moves.length} moves, ` +
          `${positions.frames.length} positions, ${fwdS.length} edges (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    }
    frontier = next;
  }
  frontier = [];

  // -- colour-blindness: second arrivals behave like their shape's representative -------------------------
  if (complete) {
    for (const { shape, state } of samples) {
      const a = snap(state);
      const rec = sampleEdges.get(shape)!;
      for (const token of adapter.tokens) {
        const nx = adapter.apply(state, token);
        const e = rec.get(token);
        if ((nx === null) !== (e === undefined)) {
          findings.add('legality_not_colour_blind', { shape, token, legal_here: nx !== null });
          continue;
        }
        if (nx === null || e === undefined) continue;
        const b = snap(nx);
        if (!consistent(moves[e.m], a.pos, b.pos) || shapeId.get(b.key) !== e.t) {
          findings.add('move_not_colour_blind', { shape, token });
        }
      }
    }
  }
  // -- a permutation group after all? ---------------------------------------------------------------------
  // A shape-shifting puzzle whose turns are never blocked is a permutation group on positions (empty ones included):
  // when every token was legal in every shape expanded, each token is one move, and every move's map was observed on
  // every position, the moves ARE the group and no shape graph is needed, however many shapes there are.
  const Nseen = positions.frames.length;
  const oneMovePerToken = adapter.tokens.every((t) => (byToken.get(t) ?? []).length === 1);
  const groupModel = everyTokenLegal && oneMovePerToken && moves.every((m) => m.img.size === Nseen);
  const groupEvidence = walkGroup ? walkStates : parent.length;
  if (groupModel && (parent.length > 1 || walkGroup)) {
    complete = true;
    reason = `a permutation group: every token was legal in all ${groupEvidence} ${walkGroup ? 'states of a random walk' : 'shapes expanded'}, each token is one ` +
      `fixed permutation, observed on all ${Nseen} positions (no shape graph needed)`;
    parent.length = 1;
    parentMove.length = 1;
    fwdS.length = 0;
    fwdM.length = 0;
    fwdT.length = 0;
    for (let m = 0; m < moves.length; m++) {
      if (adapter.tokens.includes(moves[m].token)) {
        fwdS.push(0);
        fwdM.push(m);
        fwdT.push(0);
      }
    }
  }

  // -- full permutations -----------------------------------------------------------------------------------
  const N = positions.frames.length;
  const M = moves.length;
  const images = new Int32Array(M * N);
  const done = new Uint8Array(M);
  for (let m = 0; m < M; m++) {
    if (done[m]) continue;
    const rec = moves[m];
    const perm = new Int32Array(N).fill(-1);
    const used = new Uint8Array(N);
    for (const [a, b] of rec.img) {
      perm[a] = b;
      used[b] = 1;
    }
    if (rec.partner === m) {
      for (let p = 0; p < N; p++) if (perm[p] < 0) perm[p] = p;
    } else {
      const free: number[] = [];
      for (let p = 0; p < N; p++) if (perm[p] < 0 && !used[p]) {
        perm[p] = p;
        used[p] = 1;
      }
      for (let p = 0; p < N; p++) if (!used[p]) free.push(p);
      let k = 0;
      for (let p = 0; p < N; p++) if (perm[p] < 0) perm[p] = free[k++];
    }
    images.set(perm, m * N);
    done[m] = 1;
    if (rec.partner !== m) {
      const inv = new Int32Array(N);
      for (let p = 0; p < N; p++) inv[perm[p]] = p;
      images.set(inv, rec.partner * N);
      done[rec.partner] = 1;
    }
  }

  // -- check walks on the unmodified engine ----------------------------------------------------------------
  const checks: Array<{ moves: number[]; colours: number[] }> = [];
  const empty = adapter.colours.length;
  for (let w = 0; w < opts.checkWalks; w++) {
    let state = home;
    let a = homeSnap;
    const walk: number[] = [];
    for (let step = 0; step < opts.walkLength; step++) {
      if (!groupModel) {
        // only from a shape whose moves were all recorded: a shape found but never expanded (the frontier of an
        // export that stopped at its budget) has no edges out, so a walk must end on it, not pass through it
        const here = shapeId.get(a.key);
        if (here === undefined || here >= expandedCount) {
          findings.add('walk_left_the_export', { walk: w, step, reason: 'unexpanded shape' });
          break;
        }
      }
      const order = [...adapter.tokens].sort(() => rng() - 0.5);
      let moved = false;
      for (const token of order) {
        const nx = adapter.apply(state, token);
        if (nx === null) continue;
        const b = snap(nx);
        const m = lookup(token, a.pos, b.pos);
        if (m < 0 || b.pos.some((x) => x >= N) || (!groupModel && !shapeId.has(b.key))) {
          findings.add('walk_left_the_export', { walk: w, step, token });
          break;
        }
        walk.push(m);
        state = nx;
        a = b;
        moved = true;
        break;
      }
      if (!moved) break;
    }
    const colours = new Array<number>(N).fill(empty);
    for (let i = 0; i < W; i++) colours[a.pos[i]] = colourOf[i];
    checks.push({ moves: walk, colours });
  }

  shapeId.clear();

  // -- edges in compressed rows: forward edges and their reverses, by source then move ----------------------
  const S = parent.length;
  const F = fwdS.length;
  const counts = new Float64Array(S + 1);
  const fs = fwdS.view();
  const fm = fwdM.view();
  const ft = fwdT.view();
  for (let e = 0; e < F; e++) {
    counts[fs[e] + 1] += 1;
    counts[ft[e] + 1] += 1;
  }
  for (let s = 0; s < S; s++) counts[s + 1] += counts[s];
  const fill = counts.slice(0, S);
  const bm = new Int32Array(2 * F);
  const bt = new Int32Array(2 * F);
  const bk = new Uint8Array(2 * F);
  for (let e = 0; e < F; e++) {
    let k = fill[fs[e]]++;
    bm[k] = fm[e];
    bt[k] = ft[e];
    bk[k] = 0;
    k = fill[ft[e]]++;
    bm[k] = moves[fm[e]].partner;
    bt[k] = fs[e];
    bk[k] = 1;
  }
  const outM = new Grow(Math.max(16, F));
  const outT = new Grow(Math.max(16, F));
  const outK = new Grow(Math.max(16, F));
  const edgePtr = new Float64Array(S + 1);
  const idxs: number[] = [];
  for (let s = 0; s < S; s++) {
    idxs.length = 0;
    for (let k = counts[s]; k < counts[s + 1]; k++) idxs.push(k);
    idxs.sort((x, y) => bm[x] - bm[y] || bk[x] - bk[y]);
    let last = -1;
    for (const k of idxs) {
      if (bm[k] === last) {
        if (outT.data[outT.length - 1] !== bt[k]) findings.add('edge_conflict', { shape: s, move: moves[bm[k]].token });
        continue;
      }
      last = bm[k];
      outM.push(bm[k]);
      outT.push(bt[k]);
      outK.push(bk[k]);
    }
    edgePtr[s + 1] = outM.length;
  }
  const edgeMove = Int32Array.from(outM.view());
  const edgeTarget = Int32Array.from(outT.view());
  const edgeKind = Uint8Array.from(outK.view());

  // -- write ----------------------------------------------------------------------------------------------------
  rmSync(opts.out, { recursive: true, force: true });
  mkdirSync(opts.out, { recursive: true });
  const arrays: Record<string, { file: string; dtype: string; shape: number[]; sha256: string }> = {};
  const write = (name: string, data: ArrayBufferView, dtype: string, shape: number[]): void => {
    const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    const file = `${name}.${dtype}`;
    writeFileSync(join(opts.out, file), buf);
    arrays[name] = { file, dtype, shape, sha256: createHash('sha256').update(buf).digest('hex') };
  };
  write('images', images, 'i32', [M, N]);
  write('parent', Int32Array.from(parent), 'i32', [S]);
  write('parent_move', Int32Array.from(parentMove), 'i32', [S]);
  write('edge_ptr', edgePtr, 'f64', [S + 1]);
  write('edge_move', edgeMove, 'i32', [edgeMove.length]);
  write('edge_target', edgeTarget, 'i32', [edgeTarget.length]);
  write('edge_kind', edgeKind, 'u8', [edgeKind.length]);

  // move names: unique; a token that gives several moves gets #2, #3 ...
  const seen = new Map<string, number>();
  const names = moves.map((m) => {
    const k = (seen.get(m.token) ?? 0) + 1;
    seen.set(m.token, k);
    return k === 1 ? m.token : `${m.token}#${k}`;
  });
  const legalAtHome = new Set(Array.from(edgeMove.subarray(0, edgePtr[1])));
  const header = {
    format: FORMAT,
    name: adapter.id,
    title: adapter.title,
    source: { project: 'Cube_Modeling', app: adapter.app, ...gitInfo(join(__dirname, '../../..')) },
    notes: adapter.notes ?? [],
    colours: adapter.colours,
    empty,
    decimals: adapter.decimals ?? 4,
    tokens: adapter.tokens,
    counts: { positions: N, moves: M, shapes: S, edges: edgeMove.length, stickers: W, tokens: adapter.tokens.length },
    every_move_legal_at_home: legalAtHome.size === M,
    group_model: groupModel,
    expanded_shapes: groupModel ? 1 : expandedCount,
    group_evidence_shapes: groupModel ? groupEvidence : 0,
    moves: moves.map((m, i) => ({ name: names[i], token: m.token, inverse: m.partner, observed: m.img.size })),
    positions: positions.frames,
    // keys are `${piece}:${sticker}` by the adapters' convention: which stickers the app holds to be one piece
    home: { positions: Array.from(homeSnap.pos), colours: Array.from(colourOf), keys: homeStickers.map((s) => s.key), parts: homeStickers.map((s) => s.part ?? '') },
    complete,
    reason,
    depths,
    findings: findings.counts,
    finding_examples: findings.examples,
    checks,
    arrays,
    seconds: (Date.now() - t0) / 1000,
  };
  const hash = createHash('sha256').update(JSON.stringify([header.name, header.counts, Object.values(arrays).map((a) => a.sha256)])).digest('hex');
  writeFileSync(join(opts.out, 'header.json'), JSON.stringify({ ...header, hash }));
  const result: HarnessResult = {
    id: adapter.id, complete, reason, positions: N, moves: M, shapes: S, edges: edgeMove.length, stickers: W,
    seconds: (Date.now() - t0) / 1000, findings: findings.counts,
  };
  log(`  ${adapter.id}: ${complete ? 'complete' : 'INCOMPLETE (' + reason + ')'}: ${S} shapes, ${M} moves, ${N} positions, ` +
      `${W} stickers, ${edgeMove.length} edges, findings ${JSON.stringify(findings.counts)} (${result.seconds.toFixed(1)} s)`);
  return result;
}
