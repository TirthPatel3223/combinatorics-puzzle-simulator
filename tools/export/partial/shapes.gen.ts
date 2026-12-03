/**
 * Shape-graph export for the solving pipeline (Cube_Solving_Pipeline, core/partial_io.py there).
 *
 * The Curvy Copter and the Curvy Copter Plus jumble: a turn can stop part way, where other edges' cuts
 * line up, and the puzzle changes shape. Which moves are legal depends on the shape (where the pieces
 * are, colours ignored), and only this app's engine decides it. So the engine enumerates every shape
 * reachable from solved, breadth first, with every legal move of each, and writes them out with the
 * moves as exact permutations of sticker positions. The pipeline verifies the export and does the rest.
 *
 *   - a placement is a piece kind at a world pose, modulo the kind's own symmetry (an edge's 2-fold, a
 *     corner's 3-fold; petals, triangles and X-pieces have none); a position is (placement, sticker);
 *   - a fixed move is an edge axis and an exact rotation about it. Its token is what a person types:
 *     `UF+` / `UF-` (turn to the next stop clockwise / anticlockwise) or `UF` (half turn);
 *   - at every shape, each of the 36 tokens is resolved with the engine's own rules (memoised, see
 *     curvy.ts; checked against the unmodified engine by differential.gen.ts);
 *   - for every edge the reverse is checked where it leads (R1): an exact reverse that no token reaches
 *     but that the engine's turnCheck clears becomes an `undo` edge (what the app's undo does).
 *
 * Run (Git Bash; one variant per run):
 *   VARIANT=curvy-copter npx vitest run --config tools/export/partial/vitest.config.ts shapes
 *   VARIANT=curvy-copter-plus npx vitest run --config tools/export/partial/vitest.config.ts shapes
 * Budget: MAX_SHAPES, MAX_HOURS, MAX_RSS_GB (and HEAP_MB for the Node heap, see vitest.config.ts).
 * ARRIVAL_CHECK: fraction of second arrivals at a known shape that are re-expanded and compared (default 1).
 * Output: tools/export/out/partial/<variant>/, or EXPORT_DIR. Format puzzle-partial/1:
 *   header.json, images.i32 (moves x positions: where the content of each position goes), parent.i32,
 *   parent_move.i16, edge_ptr.i64, edge_move.i16, edge_target.i32, edge_kind.u8 (0 token, 1 undo).
 */
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { EDGES } from '../../../src/curvy/geometry';
import { type AppliedTurn, resolveTurn } from '../../../src/curvy/notation';
import { CurvyState } from '../../../src/curvy/state';
import { mulberry32 } from '../../../src/puzzle/moves';
import { type BfsResult, type ShapeAdapter, rss, searchShapes, treeState } from './bfs';
import { ALL_TOKENS, COLORS, CurvyTables, type CurvyVariant, FACES, type Successor, TOKENS, VARIANTS, tokenName } from './curvy';
import * as X from './exact';

const FORMAT = 'puzzle-partial/1';
const CHECK_WALKS = Number(process.env.CHECK_WALKS ?? 20);
const SEED = 20261120;

function gitInfo(): { commit: string; dirty: boolean; exporter_dirty: boolean } {
  try {
    const commit = execSync('git rev-parse HEAD', { cwd: __dirname }).toString().trim();
    const dirty = execSync('git status --porcelain -- src', { cwd: join(__dirname, '../../..') }).toString().trim() !== '';
    const exporterDirty = execSync('git status --porcelain -- tools/export', { cwd: join(__dirname, '../../..') }).toString().trim() !== '';
    return { commit, dirty, exporter_dirty: exporterDirty };
  } catch {
    return { commit: 'unknown', dirty: true, exporter_dirty: true };
  }
}

/** The Curvy Copter seen through the generic search's adapter. */
class CurvyAdapter implements ShapeAdapter<Int32Array, Successor> {
  readonly keyLength: number;
  readonly packLength: number;
  /** tokens[move] counts how often each token kind ('+', '-', half) resolved to that move. */
  readonly tokenTally = new Map<number, [number, number, number]>();
  constructor(readonly t: CurvyTables) {
    this.keyLength = t.pieces;
    this.packLength = t.pieces;
  }
  home(): Int32Array {
    return this.t.home();
  }
  key(s: Int32Array, out: Int32Array): void {
    this.t.key(s, out);
  }
  expand(s: Int32Array): Successor[] {
    const out = this.t.expand(s);
    for (const x of out) {
      let tally = this.tokenTally.get(x.move);
      if (!tally) this.tokenTally.set(x.move, (tally = [0, 0, 0]));
      tally[x.token]++;
    }
    return out;
  }
  reverse(next: Int32Array, succ: Successor): 'token' | 'undo' | 'blocked' {
    return this.t.reverse(next, succ);
  }
  inverse(move: number): number {
    return this.t.inverseTurn(move);
  }
  pack(s: Int32Array, out: Int32Array, offset: number): void {
    out.set(s, offset);
  }
  unpack(buf: Int32Array, offset: number): Int32Array {
    return buf.slice(offset, offset + this.packLength);
  }
  apply(s: Int32Array, move: number): Int32Array {
    return this.t.applyMove(s, move);
  }
  describe(move: number): string {
    return `${EDGES[this.t.turnAxis[move]]}@${((this.t.turnAngle(move) * 180) / Math.PI).toFixed(2)}`;
  }
  memo(): Record<string, number> {
    return this.t.memoSizes();
  }
}

interface MoveDef {
  turn: number;
  name: string;
  token: string;
  axis: number;
  angle: number;
}

/** The fixed moves: every turn on an edge, plus every inverse, by axis and then by angle. */
function moveList(t: CurvyTables, used: Iterable<number>, tally: Map<number, [number, number, number]>, findings: Record<string, unknown>): MoveDef[] {
  const turns = new Set<number>(used);
  for (const m of [...turns]) turns.add(t.inverseTurn(m));
  const order = [...turns].sort((a, b) => {
    if (t.turnAxis[a] !== t.turnAxis[b]) return t.turnAxis[a] - t.turnAxis[b];
    const da = Math.abs(t.turnAngle(a));
    const db = Math.abs(t.turnAngle(b));
    if (Math.abs(da - db) > 1e-9) return da - db;
    return t.turnAngle(a) - t.turnAngle(b); // clockwise (negative) first
  });
  const multi: unknown[] = [];
  const defs = order.map((turn): MoveDef => {
    const axis = t.turnAxis[turn];
    const angle = t.turnAngle(turn);
    const edge = EDGES[axis];
    const deg = (Math.abs(angle) * 180) / Math.PI;
    const half = Math.abs(Math.abs(angle) - Math.PI) < 1e-9;
    const name = half ? edge : `${edge}${angle < 0 ? '+' : '-'}@${deg.toFixed(2)}`;
    const tal = tally.get(turn);
    let token: string;
    if (tal && tal.some((x) => x > 0)) {
      const kinds = tal.map((x, k) => (x > 0 ? k : -1)).filter((k) => k >= 0);
      if (kinds.length > 1) multi.push({ move: name, tokens: Object.fromEntries(kinds.map((k) => [`${edge}${TOKENS[k]}`, tal[k]])) });
      const best = tal.indexOf(Math.max(...tal));
      token = `${edge}${TOKENS[best]}`;
    } else token = '';
    return { turn, name, token, axis, angle };
  });
  // a move that no token ever reaches is only made as the exact reverse of its inverse (the app's undo)
  const byTurn = new Map(defs.map((d) => [d.turn, d]));
  for (const d of defs) if (!d.token) d.token = `${byTurn.get(t.inverseTurn(d.turn))!.token}⁻¹`;
  const names = new Set(defs.map((d) => d.name));
  if (names.size !== defs.length) throw new Error('two fixed moves got the same name');
  findings.moves_with_several_tokens = { count: multi.length, examples: multi.slice(0, 20) };
  return defs;
}

function sha(buf: Uint8Array): string {
  return createHash('sha256').update(buf).digest('hex');
}

function bytesOf(a: Int32Array | Int16Array | Uint8Array | BigInt64Array): Uint8Array {
  return new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
}

function exportVariant(variant: CurvyVariant): void {
  const meta = VARIANTS[variant];
  const out = process.env.EXPORT_DIR ?? join(__dirname, '..', 'out', 'partial', variant);
  mkdirSync(out, { recursive: true });
  for (const f of ['header.json', 'growth.json', 'log.txt']) rmSync(join(out, f), { force: true });
  const logFile = join(out, 'log.txt');
  const log = (msg: string) => {
    console.log(msg);
    appendFileSync(logFile, `${new Date().toISOString()} ${msg}\n`);
  };
  const t0 = performance.now();
  const tables = new CurvyTables(variant);
  if (tables.rule !== 'engine') throw new Error("the export uses the engine's own rules only");
  const ad = new CurvyAdapter(tables);
  log(`${meta.title}: ${tables.pieces} pieces; symmetries per kind ${tables.sym.map((s) => s.length).join(', ')}`);

  const bfs: BfsResult = searchShapes(ad, {
    maxShapes: Number(process.env.MAX_SHAPES ?? 60_000_000),
    maxHours: Number(process.env.MAX_HOURS ?? 20),
    maxRssGb: Number(process.env.MAX_RSS_GB ?? 24),
    arrivalCheck: Number(process.env.ARRIVAL_CHECK ?? 1),
    log,
  });
  const source = { project: 'Cube_Modeling', ...gitInfo(), variant, model_variant: meta.model, exporter: 'tools/export/partial/shapes.gen.ts', engine: tables.engineConstants() };
  const findings: Record<string, unknown> = {
    ...bfs.findings,
    colour_blindness: tables.r2,
    long_way_stops: tables.longWay,
    coincident_tokens: tables.coincidentTokens,
  };
  const growth = { format: FORMAT, name: meta.name, complete: bfs.complete, reason: bfs.reason, depths: bfs.depths, seconds: bfs.seconds, source };
  writeFileSync(join(out, 'growth.json'), JSON.stringify(growth, null, 1) + '\n');
  if (!bfs.complete) {
    const kinds = tables.model.shapes.map((sh, k) => [sh.kind, tables.plShape.filter((x) => x === k).length] as const);
    const seen = {
      shapes_so_far: bfs.shapes,
      placements: tables.placementCount,
      placements_by_kind: Object.fromEntries(kinds),
      positions_so_far: kinds.reduce((n, [, c], k) => n + c * tables.model.shapes[k].stickerFaces.length, 0),
      transforms: tables.xformCount,
      turns: tables.turnCount,
    };
    writeFileSync(join(out, 'header.json'), JSON.stringify({ ...growth, title: meta.title, counts: { ...seen, ...bfs.counts }, findings }, null, 1) + '\n');
    log(`STOPPED: ${bfs.reason}. Growth curve in ${join(out, 'growth.json')}; no arrays were written.`);
    return;
  }

  // -- moves -------------------------------------------------------------------------------------------
  const used = new Set<number>(bfs.edgeMove);
  const moves = moveList(tables, used, ad.tokenTally, findings);
  const moveIndex = new Map(moves.map((d, k) => [d.turn, k]));
  const M = moves.length;
  const inverse = moves.map((d) => moveIndex.get(tables.inverseTurn(d.turn))!);

  // -- positions -----------------------------------------------------------------------------------------
  const PL = tables.placementCount;
  const stickers = tables.model.shapes.map((s) => s.stickerFaces.length);
  const offset = new Int32Array(PL + 1);
  for (let p = 0; p < PL; p++) offset[p + 1] = offset[p] + stickers[tables.plShape[p]];
  const N = offset[PL];
  const D = tables.model.pieces.reduce((n, p) => n + p.stickers.length, 0);
  const frames = tables.model.shapes.map((_, k) => tables.stickerFrames(k));
  const positions = [];
  for (let p = 0; p < PL; p++) {
    const k = tables.plShape[p];
    const m = X.toFloat(tables.plMat[p]);
    for (let j = 0; j < stickers[k]; j++) {
      const f = frames[k][j];
      const mv = (v: readonly number[]) => [0, 1, 2].map((r) => m[3 * r] * v[0] + m[3 * r + 1] * v[1] + m[3 * r + 2] * v[2]);
      positions.push({ placement: p, sticker: j, kind: tables.model.shapes[k].kind, centre: mv(f.centre), normal: mv(f.normal), tangent: mv(f.tangent) });
    }
  }
  const colourOf = (face: string) => FACES.indexOf(face as (typeof FACES)[number]);
  /** Position of every piece's every sticker in a state (piece order, sticker order). */
  const stickerPositions = (st: CurvyState): number[] => {
    const outPos: number[] = [];
    for (let i = 0; i < tables.pieces; i++) {
      const shape = tables.model.pieces[i].shape;
      const [pl, rep] = tables.placementOf(shape, X.snap(st.matrix(i), () => `piece ${i}`), false);
      if (pl < 0) throw new Error(`piece ${i} is at a pose the search never reached`);
      for (let j = 0; j < stickers[shape]; j++) outPos.push(offset[pl] + tables.symPerm[shape][rep][j]);
    }
    return outPos;
  };
  const solved = CurvyState.solved(tables.model);
  const homePos = stickerPositions(solved);
  const homeColours = tables.model.pieces.flatMap((p) => p.stickers.map((s) => colourOf(s.color)));
  const sortedHome = [...homePos].sort((a, b) => a - b);
  if (sortedHome.some((v, k) => v !== k) || homePos.length !== D) throw new Error('the home positions are not 0 .. D-1');
  const goal = new Array<number>(D);
  homePos.forEach((pos, k) => (goal[pos] = homeColours[k]));

  // -- images: where the content of each position goes under each move ----------------------------------
  const images = new Int32Array(M * N);
  let completed = 0;
  for (let mi = 0; mi < M; mi++) {
    const { turn, axis } = moves[mi];
    const row = images.subarray(mi * N, (mi + 1) * N);
    row.fill(-1);
    const hit = new Uint8Array(N);
    for (let p = 0; p < PL; p++) {
      const k = tables.plShape[p];
      const rep = tables.plReps[p].find((x) => x >= 0)!;
      const moving = (tables.catOf(rep, axis) & 1) !== 0;
      if (!moving) {
        for (let j = 0; j < stickers[k]; j++) row[offset[p] + j] = offset[p] + j;
        continue;
      }
      const [pl2, q] = tables.placementOf(k, X.mul(tables.turnMat[turn], tables.plMat[p], () => 'image'), false);
      if (pl2 < 0) continue; // never observed: completed below
      for (let j = 0; j < stickers[k]; j++) row[offset[p] + j] = offset[pl2] + tables.symPerm[k][q][j];
    }
    for (let i = 0; i < N; i++) {
      if (row[i] < 0) continue;
      if (hit[row[i]]) throw new Error(`move ${moves[mi].name}: two positions go to position ${row[i]} (a moving placement lands on a stationary one)`);
      hit[row[i]] = 1;
    }
    const free: number[] = [];
    for (let i = 0; i < N; i++) if (!hit[i]) free.push(i);
    let f = 0;
    for (let i = 0; i < N; i++) {
      if (row[i] >= 0) continue;
      row[i] = free[f++];
      completed++;
    }
    if (f !== free.length) throw new Error('images: completion did not give a bijection');
  }

  // -- check walks on the unmodified engine -------------------------------------------------------------
  const checks = [];
  const model = tables.model; // the app's model and its own orientation table
  for (let k = 0; k < CHECK_WALKS; k++) {
    const rng = mulberry32(SEED + k);
    const want = 20 + Math.floor(rng() * 181);
    const st = CurvyState.solved(model);
    const tokens: string[] = [];
    const fixed: number[] = [];
    const steps: number[][] = [];
    for (let tries = 0; tries < 50 * want && fixed.length < want; tries++) {
      const n = ALL_TOKENS[Math.floor(rng() * ALL_TOKENS.length)];
      const r = resolveTurn(st, n);
      if (!r.ok) continue;
      const turn: AppliedTurn = r.turn;
      const tid = tables.findTurn(EDGES.indexOf(turn.edge), turn.c, turn.s);
      const mi = tid >= 0 ? moveIndex.get(tid) : undefined;
      if (mi === undefined) throw new Error(`check walk ${k}: ${tokenName(n)} made a turn the search never saw`);
      st.apply(turn, false);
      tokens.push(tokenName(n));
      fixed.push(mi);
      steps.push(stickerPositions(st));
    }
    checks.push({
      seed: SEED + k,
      tokens,
      moves: fixed,
      positions: steps,
      final_transforms: model.pieces.map((_, i) => X.rows(X.snap(st.matrix(i), () => `piece ${i}`))),
      colour_solved: st.isColourSolved(),
    });
  }

  // -- arrays ---------------------------------------------------------------------------------------------
  const S = bfs.shapes;
  const E = bfs.edgeMove.length;
  const parentMove = new Int16Array(S);
  for (let s = 0; s < S; s++) parentMove[s] = s === 0 ? -1 : moveIndex.get(bfs.parentMove[s])!;
  const edgeMove = new Int16Array(E);
  for (let e = 0; e < E; e++) edgeMove[e] = moveIndex.get(bfs.edgeMove[e])!;
  const edgePtr = new BigInt64Array(S + 1);
  for (let s = 0; s <= S; s++) edgePtr[s] = BigInt(bfs.edgePtr[s]);
  const arrays: Record<string, { file: string; dtype: string; shape: number[]; sha256: string }> = {};
  const write = (name: string, file: string, dtype: string, shape: number[], data: Int32Array | Int16Array | Uint8Array | BigInt64Array) => {
    const bytes = bytesOf(data);
    writeFileSync(join(out, file), bytes);
    arrays[name] = { file, dtype, shape, sha256: sha(bytes) };
  };
  write('images', 'images.i32', '<i4', [M, N], images);
  write('parent', 'parent.i32', '<i4', [S], bfs.parent);
  write('parent_move', 'parent_move.i16', '<i2', [S], parentMove);
  write('edge_ptr', 'edge_ptr.i64', '<i8', [S + 1], edgePtr);
  write('edge_move', 'edge_move.i16', '<i2', [E], edgeMove);
  write('edge_target', 'edge_target.i32', '<i4', [E], bfs.edgeTarget);
  write('edge_kind', 'edge_kind.u8', '|u1', [E], bfs.edgeKind);

  // -- degrees and depth ------------------------------------------------------------------------------------
  let dmin = Infinity;
  let dmax = 0;
  let dsum = 0;
  let dead = 0;
  for (let s = 0; s < S; s++) {
    const d = bfs.edgePtr[s + 1] - bfs.edgePtr[s];
    dmin = Math.min(dmin, d);
    dmax = Math.max(dmax, d);
    dsum += d;
    if (d <= 1) dead++;
  }
  const undoEdges = bfs.edgeKind.reduce((n, k) => n + k, 0);
  const counts = {
    pieces: tables.pieces,
    stickers: D,
    placements: PL,
    placements_by_kind: Object.fromEntries(tables.model.shapes.map((sh, k) => [sh.kind, tables.plShape.filter((x) => x === k).length])),
    positions: N,
    transforms: tables.xformCount,
    moves: M,
    shapes: S,
    edges: E,
    token_edges: E - undoEdges,
    undo_edges: undoEdges,
    max_depth: bfs.depths[bfs.depths.length - 1].depth,
    legal_moves_min: dmin,
    legal_moves_mean: dsum / S,
    legal_moves_max: dmax,
    dead_end_shapes: dead,
    image_entries_completed: completed,
    ...bfs.counts,
  };
  const hashInput = JSON.stringify([FORMAT, meta.name, variant, source.commit, N, M, S, E, D, moves.map((d) => d.name), inverse, goal, Object.keys(arrays).sort().map((k) => arrays[k].sha256)]);
  const header = {
    format: FORMAT,
    name: meta.name,
    title: meta.title,
    complete: true,
    source,
    colours: FACES.map((f) => ({ face: f, hex: COLORS[f] })),
    empty: FACES.length,
    denominator: X.DEN,
    kinds: tables.model.shapes.map((sh, k) => ({
      name: sh.kind,
      stickers: sh.stickerFaces,
      symmetry: tables.sym[k].map(X.rows),
      sticker_permutation: tables.symPerm[k],
    })),
    pieces: tables.model.pieces.map((p) => ({ id: p.id, kind: p.kind, slot: p.slot, home: X.rows(X.fromInteger(p.home)), stickers: p.stickers.map((s) => ({ face: s.face, colour: colourOf(s.color) })) })),
    placements: tables.plMat.map((m, p) => ({ kind: tables.model.shapes[tables.plShape[p]].kind, rotation: X.rows(m), offset: offset[p] })),
    moves: moves.map((d, k) => ({
      name: d.name,
      token: d.token,
      axis: d.axis,
      edge: EDGES[d.axis],
      angle: (d.angle * 180) / Math.PI,
      cos: tables.turnC[d.turn],
      sin: tables.turnS[d.turn],
      rotation: X.rows(tables.turnMat[d.turn]),
      inverse: inverse[k],
    })),
    positions,
    home: { positions: homePos, colours: homeColours, goal },
    counts,
    depths: bfs.depths,
    findings,
    checks,
    timing: { bfs_seconds: bfs.seconds, total_seconds: (performance.now() - t0) / 1000, peak_rss_gb: rss() },
    memo: tables.memoSizes(),
    arrays,
    hash: sha(new TextEncoder().encode(hashInput)),
  };
  writeFileSync(join(out, 'header.json'), JSON.stringify(header) + '\n');
  log(
    `${meta.title}: ${S} shapes, depth ${counts.max_depth}, ${E} edges (${undoEdges} undo), ${M} moves, ${PL} placements, ${N} positions; ` +
      `legal moves per shape ${dmin}/${(dsum / S).toFixed(2)}/${dmax}; ${dead} dead ends; ` +
      `findings ${JSON.stringify({ blocked: bfs.findings.blocked_reverse.count, arrival: bfs.findings.arrival_mismatch.count, r2: Object.fromEntries(Object.entries(tables.r2).map(([k, f]) => [k, f.count])) })}; ` +
      `${header.timing.total_seconds.toFixed(0)} s. Written to ${out}`,
  );
  void treeState;
}

const variant = process.env.VARIANT as CurvyVariant | undefined;

it.skipIf(!variant)('exports the shape graph of a Curvy Copter variant for the solving pipeline', () => {
  if (!variant || !(variant in VARIANTS)) throw new Error(`VARIANT must be one of ${Object.keys(VARIANTS).join(', ')}`);
  exportVariant(variant);
});
