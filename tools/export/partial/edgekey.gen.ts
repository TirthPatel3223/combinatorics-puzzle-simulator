/**
 * Diagnosis only (not an export): is legality on a Curvy Copter variant a function of the 12 edge poses?
 *
 * Matt Galla says the Plus's cuts are the minimum for "Liberty unbandaging": a turn is blocked only by
 * primary pieces (the edges). If the engine agrees, an exact shape key needs only the edge placements (at
 * most 3^12 values). This runs the breadth-first search from solved, expanding every shape up to
 * EXPAND_DEPTH (the Plus: 8), and records for every expanded shape its edge key (the placement of each of
 * the 12 edges) and the resolution of all 36 tokens (blocked, or the exact turn it makes). Shapes with one
 * edge key must all resolve the tokens alike; any that do not are conflicts, classified as
 *   - blocked/free: a token blocked in one shape and legal in another,
 *   - different stop: legal in both but turning to different angles.
 * Refinements are tested the same way, and also for their successors (equal refined keys must lead, by
 * every legal token, to equal refined keys again):
 *   - straddle: the edge key plus, per axis, the occupied non-edge placements that cross that axis's cut;
 *   - straddle+touch: plus those lying on the cut cone (within EXACT_TOL);
 *   - moving: plus, per axis, the non-edge placements that turn with that axis.
 * Refined keys are compared by a 64-bit hash (collisions are counted by a second, independent hash).
 *
 *   EDGEKEY=1 VARIANT=curvy-copter-plus EXPAND_DEPTH=8 npx vitest run --config tools/export/partial/vitest.config.ts edgekey
 *   EDGEKEY=1 VARIANT=curvy-copter npx vitest run --config tools/export/partial/vitest.config.ts edgekey
 * Writes tools/export/out/partial/edgekey-<variant>.json (or to EXPORT_DIR).
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { EXACT_TOL } from '../../../src/curvy/config';
import { EDGES } from '../../../src/curvy/geometry';
import { CurvyState } from '../../../src/curvy/state';
import { type Mat3, mat3Mul, mat3Transpose, mat3Vec } from '../../../src/puzzle/vec';
import { ShapeIndex, hashKey, rss } from './bfs';
import { CATEGORY, CurvyTables, type CurvyVariant, TOKENS, VARIANTS } from './curvy';
import * as X from './exact';

const OUT = process.env.EXPORT_DIR ?? join(__dirname, '..', 'out', 'partial');
const NAX = 12;
const NTOK = 36;

/** Two independent 32-bit hashes, fed one integer at a time. */
class Hash2 {
  a = 0x811c9dc5;
  b = 0x9747b28c;
  reset(): this {
    this.a = 0x811c9dc5;
    this.b = 0x9747b28c;
    return this;
  }
  add(x: number): void {
    this.a = Math.imul(this.a ^ x, 0x01000193) >>> 0;
    this.b = Math.imul(this.b ^ (x + 0x9e3779b9), 0x5bd1e995) >>> 0;
    this.b = (this.b ^ (this.b >>> 15)) >>> 0;
  }
  /** 52 bits as one number (the map key) and the rest. */
  key(): number {
    return this.a * 1048576 + (this.b >>> 12);
  }
}

interface EdgeEntry {
  first: number;
  res: string;
  count: number;
  distinct: string[];
}

interface RefEntry {
  check: number;
  res: number;
  succ: number;
  count: number;
  resConflict: boolean;
  succConflict: boolean;
}

interface RefStats {
  name: string;
  map: Map<number, RefEntry>;
  hashCollisions: number;
}

it.skipIf(process.env.EDGEKEY !== '1')('diagnoses whether the edge poses alone decide legality', () => {
  const variant = (process.env.VARIANT ?? 'curvy-copter-plus') as CurvyVariant;
  if (!(variant in VARIANTS)) throw new Error(`unknown VARIANT ${variant}`);
  const expandDepth = Number(process.env.EXPAND_DEPTH ?? 1000);
  const maxGb = Number(process.env.MAX_RSS_GB ?? 8);
  mkdirSync(OUT, { recursive: true });
  const logFile = join(OUT, `edgekey-${variant}.log`);
  writeFileSync(logFile, '');
  const log = (m: string) => {
    console.log(m);
    appendFileSync(logFile, `${new Date().toISOString()} ${m}\n`);
  };
  const t0 = performance.now();
  const t = new CurvyTables(variant);
  const model = t.model;
  const P = t.pieces;
  const edgePieces = model.pieces.filter((p) => p.kind === 'edge').map((p) => p.id);
  const isEdge = model.pieces.map((p) => p.kind === 'edge');

  // -- names ---------------------------------------------------------------------------------------------
  const turnName = (id: number): string => {
    if (id < 0) return 'blocked';
    const ang = t.turnAngle(id);
    const edge = EDGES[t.turnAxis[id]];
    return Math.abs(Math.abs(ang) - Math.PI) < 1e-9 ? edge : `${edge}${ang < 0 ? '+' : '-'}@${((Math.abs(ang) * 180) / Math.PI).toFixed(2)}`;
  };
  const tokenName = (k: number) => `${EDGES[Math.floor(k / 3)]}${TOKENS[k % 3]}`;
  const axesKey = (m: Mat3, axes: readonly (readonly number[])[]) =>
    axes
      .map((v) => mat3Vec(m, v as [number, number, number]).map((x) => Math.round(x * 1e6)).join(','))
      .sort()
      .join(';');
  const insideAxes = model.shapes.map((sh) => sh.constraints.flatMap((c) => (c.kind === 'cone' && c.inside ? [c.axis] : [])));
  const homePlacement = new Map<number, string>();
  const home = t.home();
  model.pieces.forEach((p, i) => homePlacement.set(t.xfPl[home[i]], p.slot));
  // slots by the cones a piece sits inside (corners and small triangles are mechanically alike)
  const slotsAnyKind = new Map<string, string>();
  model.pieces.forEach((p) => slotsAnyKind.set(axesKey(p.home, insideAxes[p.shape]), `${p.slot} ${p.kind} slot`));
  const describe = (pl: number): string => {
    const k = t.plShape[pl];
    const kind = model.shapes[k].kind;
    const m = X.toFloat(t.plMat[pl]);
    if (homePlacement.has(pl)) return `${kind} #${pl} flush in its ${homePlacement.get(pl)} slot`;
    const where = slotsAnyKind.get(axesKey(m, insideAxes[k]));
    const c = mat3Vec(m, model.shapes[k].samples.center).map((x) => x.toFixed(2)).join(', ');
    return where ? `${kind} #${pl} in the ${where}${where.includes(kind) ? ', turned so it is not flush' : ''} (centre ${c})` : `${kind} #${pl} between slots (centre ${c})`;
  };

  // -- per-placement, per-axis flags for the refinements ---------------------------------------------------
  const flagCache = new Map<number, number>();
  const flags = (xf: number, axis: number): number => {
    const k = xf * NAX + axis;
    let f = flagCache.get(k);
    if (f === undefined) {
      const c = t.catOf(xf, axis);
      const [lo, hi] = t.rangeOf(xf, axis);
      const touch = (Math.abs(hi) <= EXACT_TOL && hi <= EXACT_TOL) || (Math.abs(lo) <= EXACT_TOL && lo >= -EXACT_TOL);
      f = (c & CATEGORY.STRADDLE ? 1 : 0) | (touch ? 2 : 0) | (c & CATEGORY.MOVING ? 4 : 0);
      flagCache.set(k, f);
    }
    return f;
  };
  const refinements: RefStats[] = ['straddle', 'straddle+touch', 'moving'].map((name) => ({ name, map: new Map(), hashCollisions: 0 }));
  const predicates = [(f: number) => (f & 1) !== 0, (f: number) => (f & 3) !== 0, (f: number) => (f & 4) !== 0];
  const hA = [new Hash2(), new Hash2(), new Hash2()];
  const hB = [new Hash2(), new Hash2(), new Hash2()];
  const lists: number[][] = [[], [], []];
  /** Refined keys of a state: [key, check] per refinement (edge placements, then per axis the sorted list). */
  const refinedKeys = (s: Int32Array, out: Float64Array) => {
    for (let r = 0; r < 3; r++) {
      hA[r].reset();
      hB[r].reset();
      for (const e of edgePieces) {
        hA[r].add(t.xfPl[s[e]]);
        hB[r].add(t.xfPl[s[e]] ^ 0x5555);
      }
    }
    for (let axis = 0; axis < NAX; axis++) {
      for (let r = 0; r < 3; r++) lists[r].length = 0;
      for (let i = 0; i < P; i++) {
        if (isEdge[i]) continue;
        const f = flags(s[i], axis);
        if (!f) continue;
        for (let r = 0; r < 3; r++) if (predicates[r](f)) lists[r].push(t.xfPl[s[i]]);
      }
      for (let r = 0; r < 3; r++) {
        const l = lists[r].sort((x, y) => x - y);
        hA[r].add(-1 - axis);
        hB[r].add(-7 - axis);
        for (const x of l) {
          hA[r].add(x);
          hB[r].add(x * 31 + 7);
        }
      }
    }
    for (let r = 0; r < 3; r++) {
      out[2 * r] = hA[r].key();
      out[2 * r + 1] = hB[r].key();
    }
  };

  // -- the search --------------------------------------------------------------------------------------------
  const index = new ShapeIndex(P);
  const key = new Int32Array(P);
  t.key(home, key);
  index.add(key, hashKey(key, 0x811c9dc5));
  let frontier: Int32Array[] = [home];
  let frontierLo = 0;
  const edgeMap = new Map<string, EdgeEntry>();
  const edgeKeysSeen = new Set<string>();
  const conflictPairs: { key: string; a: number; b: number; tokens: number[]; resA: number[]; resB: number[] }[] = [];
  const homeEdgeKey = edgePieces.map((e) => t.xfPl[home[e]]).join(',');
  const homeEdgeShapes: number[] = [];
  const turns = new Int16Array(NTOK);
  const moving: number[][] = [];
  const rk = new Float64Array(6);
  const rkNext = new Float64Array(6);
  const succHash = [new Hash2(), new Hash2(), new Hash2()];
  const depthRows: { depth: number; expanded: number; total: number; seconds: number; gb: number }[] = [];
  let expanded = 0;
  let stopped = '';

  for (let depth = 0; frontier.length && depth <= expandDepth; depth++) {
    const next: Int32Array[] = [];
    const nextLo = index.count;
    for (let f = 0; f < frontier.length; f++) {
      const u = frontierLo + f;
      const s = frontier[f];
      frontier[f] = undefined as unknown as Int32Array; // free as we go
      t.resolveAll(s, turns, moving);
      expanded++;
      // edge key
      const ek = edgePieces.map((e) => t.xfPl[s[e]]).join(',');
      edgeKeysSeen.add(ek);
      if (ek === homeEdgeKey) homeEdgeShapes.push(u);
      const res = turns.join(',');
      const ent = edgeMap.get(ek);
      if (!ent) edgeMap.set(ek, { first: u, res, count: 1, distinct: [res] });
      else {
        ent.count++;
        if (res !== ent.res && !ent.distinct.includes(res)) {
          if (ent.distinct.length < 16) ent.distinct.push(res);
          if (conflictPairs.length < 200) {
            const a = ent.res.split(',').map(Number);
            const diff: number[] = [];
            for (let k = 0; k < NTOK; k++) if (a[k] !== turns[k]) diff.push(k);
            conflictPairs.push({ key: ek, a: ent.first, b: u, tokens: diff, resA: a, resB: Array.from(turns) });
          }
        }
      }
      // refined keys of the shape, and of each successor by each legal token
      refinedKeys(s, rk);
      for (let r = 0; r < 3; r++) succHash[r].reset();
      const doneTurn = new Map<number, Int32Array>();
      for (let k = 0; k < NTOK; k++) {
        const turn = turns[k];
        if (turn < 0) continue;
        const axis = Math.floor(k / 3);
        let nx = doneTurn.get(turn);
        if (!nx) {
          nx = t.apply(s, moving[axis], turn);
          doneTurn.set(turn, nx);
          if (depth < expandDepth) {
            t.key(nx, key);
            const h = hashKey(key, 0x811c9dc5);
            if (index.find(key, h) < 0) {
              index.add(key, h);
              next.push(nx);
            }
          } else edgeKeysSeen.add(edgePieces.map((e) => t.xfPl[nx![e]]).join(','));
        }
        refinedKeys(nx, rkNext);
        for (let r = 0; r < 3; r++) {
          succHash[r].add(k);
          succHash[r].add(rkNext[2 * r] % 4294967296);
          succHash[r].add(Math.floor(rkNext[2 * r] / 4294967296));
          succHash[r].add(rkNext[2 * r + 1] % 4294967296);
        }
      }
      let resHash = 0x811c9dc5;
      for (let k = 0; k < NTOK; k++) resHash = Math.imul(resHash ^ (turns[k] + 2), 0x01000193) >>> 0;
      for (let r = 0; r < 3; r++) {
        const st = refinements[r];
        const kk = rk[2 * r];
        const e = st.map.get(kk);
        const sh = succHash[r].key();
        if (!e) st.map.set(kk, { check: rk[2 * r + 1], res: resHash, succ: sh, count: 1, resConflict: false, succConflict: false });
        else {
          if (e.check !== rk[2 * r + 1]) st.hashCollisions++;
          e.count++;
          if (e.res !== resHash) e.resConflict = true;
          else if (e.succ !== sh) e.succConflict = true;
        }
      }
      if ((expanded & 65535) === 0) {
        const gb = rss();
        log(`  depth ${depth}: ${f + 1}/${frontier.length} expanded, ${index.count} shapes stored, ${edgeMap.size} edge keys, ${gb.toFixed(2)} GB, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
        if (gb > maxGb) {
          stopped = `memory over ${maxGb} GB at depth ${depth}`;
          break;
        }
      }
    }
    depthRows.push({ depth, expanded: frontier.length, total: index.count, seconds: (performance.now() - t0) / 1000, gb: rss() });
    log(`depth ${depth}: ${frontier.length} shapes expanded; ${index.count} stored; ${edgeMap.size} edge keys so far`);
    if (stopped) break;
    frontier = next;
    frontierLo = nextLo;
  }

  // -- edge-key statistics ---------------------------------------------------------------------------------
  let conflictKeys = 0;
  let conflictShapes = 0;
  const byType = { blocked_free: { keys: 0, shapes: 0 }, different_stop: { keys: 0, shapes: 0 } };
  const tokenTypes = { blocked_free: 0, different_stop: 0 };
  for (const e of edgeMap.values()) {
    if (e.distinct.length < 2) continue;
    conflictKeys++;
    conflictShapes += e.count;
    const vecs = e.distinct.map((r) => r.split(',').map(Number));
    let bf = false;
    let ds = false;
    for (let k = 0; k < NTOK; k++) {
      const vals = new Set(vecs.map((v) => v[k]));
      if (vals.size < 2) continue;
      const free = [...vals].filter((v) => v >= 0);
      if (vals.has(-1)) {
        bf = true;
        tokenTypes.blocked_free++;
      }
      if (free.length >= 2) {
        ds = true;
        tokenTypes.different_stop++;
      }
    }
    if (bf) {
      byType.blocked_free.keys++;
      byType.blocked_free.shapes += e.count;
    }
    if (ds) {
      byType.different_stop.keys++;
      byType.different_stop.shapes += e.count;
    }
  }
  // examples: the non-edge placements that differ between the two shapes, and the tokens that differ
  const keyOf = (s: number) => Array.from(index.keys.subarray(s * P, (s + 1) * P));
  const nonEdge = (pl: number) => model.shapes[t.plShape[pl]].kind !== 'edge';
  const blockedFree = conflictPairs.filter((c) => c.tokens.some((k) => c.resA[k] < 0 || c.resB[k] < 0)).slice(0, 3);
  const otherStop = conflictPairs.filter((c) => !blockedFree.includes(c) && c.tokens.some((k) => c.resA[k] >= 0 && c.resB[k] >= 0)).slice(0, 2);
  const examples = [...blockedFree, ...otherStop].map((c) => {
    const ka = keyOf(c.a);
    const kb = keyOf(c.b);
    const onlyA = ka.filter((x) => !kb.includes(x) && nonEdge(x)).map(describe);
    const onlyB = kb.filter((x) => !ka.includes(x) && nonEdge(x)).map(describe);
    const a = c.resA;
    const b = c.resB;
    return {
      edge_key: c.key === homeEdgeKey ? 'all 12 edges home' : c.key,
      shapes: [c.a, c.b],
      only_in_first: onlyA,
      only_in_second: onlyB,
      tokens: c.tokens.map((k) => `${tokenName(k)}: ${turnName(a[k])} vs ${turnName(b[k])}`),
    };
  });

  // home edge key: how many such shapes, and are they cube-shaped (checked on the unmodified engine)
  let notCube = 0;
  let checkedCube = 0;
  for (const s of homeEdgeShapes.slice(0, 5000)) {
    const st = new CurvyState(model);
    const k = keyOf(s);
    // rebuild a state from the key: placements to pieces of their kind (edges by slot)
    const byKind = new Map<number, number[]>();
    for (const pl of k) {
      const sh = t.plShape[pl];
      if (!byKind.has(sh)) byKind.set(sh, []);
      byKind.get(sh)!.push(pl);
    }
    const used = new Map<number, number>();
    for (let i = 0; i < P; i++) {
      const sh = model.pieces[i].shape;
      let pl: number;
      if (isEdge[i]) pl = k.find((x) => t.plShape[x] === sh && edgeSlotOf(x) === model.pieces[i].slot)!;
      else {
        const j = used.get(sh) ?? 0;
        pl = byKind.get(sh)![j];
        used.set(sh, j + 1);
      }
      st.orient[i] = model.table.intern(mat3Mul(X.toFloat(t.plMat[pl]), mat3Transpose(model.pieces[i].home)));
    }
    checkedCube++;
    if (!st.isCubeShape()) notCube++;
  }
  function edgeSlotOf(pl: number): string | null {
    const m = X.toFloat(t.plMat[pl]);
    const a = mat3Vec(m, [0, Math.SQRT1_2, Math.SQRT1_2]);
    for (const e of EDGES) {
      const h = model.pieces.find((p) => p.kind === 'edge' && p.slot === e)!;
      const b = mat3Vec(h.home, [0, Math.SQRT1_2, Math.SQRT1_2]);
      if (Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6 && Math.abs(a[2] - b[2]) < 1e-6) return e;
    }
    return null;
  }

  const refined = refinements.map((r) => {
    let resKeys = 0;
    let resShapes = 0;
    let succKeys = 0;
    let succShapes = 0;
    for (const e of r.map.values()) {
      if (e.resConflict) {
        resKeys++;
        resShapes += e.count;
      } else if (e.succConflict) {
        succKeys++;
        succShapes += e.count;
      }
    }
    return {
      refinement: r.name,
      distinct_keys: r.map.size,
      keys_resolving_tokens_differently: resKeys,
      shapes_in_them: resShapes,
      keys_with_different_successor_keys: succKeys,
      shapes_in_those: succShapes,
      hash_check_mismatches: r.hashCollisions,
    };
  });

  const report = {
    variant,
    expand_depth: expandDepth,
    stopped: stopped || null,
    shapes_expanded: expanded,
    shapes_stored: index.count,
    depths: depthRows,
    edge_placements: t.plShape.filter((k) => model.shapes[k].kind === 'edge').length,
    edge_keys: { among_expanded_shapes: edgeMap.size, including_successors_of_the_last_depth: edgeKeysSeen.size, bound: 3 ** 12 },
    edge_key_conflicts: {
      consistent_keys: edgeMap.size - conflictKeys,
      conflicting_keys: conflictKeys,
      shapes_in_conflicting_keys: conflictShapes,
      by_type: byType,
      tokens_by_type: tokenTypes,
      note: 'a key counts under both types if its tokens differ both ways; distinct resolutions per key are capped at 16',
    },
    examples,
    home_edge_key: {
      shapes: homeEdgeShapes.length,
      not_the_home_shape: homeEdgeShapes.length - 1,
      checked_on_the_engine: checkedCube,
      of_those_not_cube_shaped: notCube,
    },
    refinements: refined,
    seconds: (performance.now() - t0) / 1000,
    peak_gb: rss(),
  };
  writeFileSync(join(OUT, `edgekey-${variant}.json`), JSON.stringify(report, null, 1) + '\n');
  log(JSON.stringify({ edge_keys: report.edge_keys, conflicts: report.edge_key_conflicts, home: report.home_edge_key, refined }));
});
