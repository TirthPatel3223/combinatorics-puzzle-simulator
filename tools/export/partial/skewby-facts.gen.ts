/**
 * Fact tables for a batched legality oracle of the MF8 Skewby Copter Plus (Cube_Solving_Pipeline,
 * puzzles/skewby/oracle.py). The same idea as facts.gen.ts for the Curvy Copter Plus, simpler: every cut goes
 * through the centre, so nothing sweeps through anything and a turn is legal exactly when no piece straddles its
 * cut. Every question the engine asks is about one pose (a piece shape at an exact world transform): see
 * skewby.ts, whose memoised resolver the differential test skewby-diff.gen.ts checks against the unmodified engine.
 *
 * The poses are the ones play reaches: simulator scrambles (engine, replayed), a breadth-first search over shapes
 * to SEED_DEPTH, and SEED_WALKS random walks. Applying every turn to every pose does not close, so a turn that
 * takes a pose outside the tables is marked unknown (-1) and the pipeline's oracle refuses it.
 *
 * Output (tools/export/out/partial/skewby-copter-plus/facts/, or EXPORT_DIR), format skewby-facts/1:
 *   header.json  axes, tokens, turns, kinds, poses, pieces, placements, array specs with sha256
 *   cat.i8       (X, 20) bit0 turns with the axis, bit1 straddles its cut
 *   cand.i32     (R, 5) rows (pose, axis, turn, target, bits) for every pose that turns with the axis and every
 *                (turn, target) column of the axis: bit0 it straddles the target's cut at the stop, bit1 just past
 *                it, bit2 just short of it, bit3 the turn is one of its own candidates for that target
 *   apply.i32    (X, T) the pose turn k takes a pose to (-1: it does not turn with k's axis, or unknown)
 *   check_*      states (a pose per piece) from random walks with every token's turn (memoised resolver)
 *   scrambles.json  the simulator's own scrambles (test inputs): moves and final poses
 *
 * Run: FACTS=1 npx vitest run --config tools/export/partial/vitest.config.ts skewby-facts
 * Options: SEED_DEPTH (default 3), SEED_WALKS (3000), WALK_LEN (600), SCRAMBLES (200), CHECK_STATES (20000).
 */
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { mulberry32 } from '../../../src/puzzle/moves';
import { CORNERS, EDGES, isEdge } from '../../../src/skewbycopter/geometry';
import { generateScramble } from '../../../src/skewbycopter/scramble';
import { SkewbyState } from '../../../src/skewbycopter/state';
import { MOVING, NAX, STRADDLE, SkewbyTables, TOKENS } from './skewby';

const FORMAT = 'skewby-facts/1';
const SEED_DEPTH = Number(process.env.SEED_DEPTH ?? 3);
const SEED_WALKS = Number(process.env.SEED_WALKS ?? 3000);
const WALK_LEN = Number(process.env.WALK_LEN ?? 600);
const SCRAMBLES = Number(process.env.SCRAMBLES ?? 200);
const CHECK_STATES = Number(process.env.CHECK_STATES ?? 20000);
const SEED = Number(process.env.SEED ?? 20261214);
const NTOK = TOKENS.length;

const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

it.skipIf(!process.env.FACTS)('exports the Skewby Copter Plus facts', () => {
  const out = process.env.EXPORT_DIR ?? join(__dirname, '..', 'out', 'partial', 'skewby-copter-plus', 'facts');
  mkdirSync(out, { recursive: true });
  rmSync(join(out, 'log.txt'), { force: true });
  const log = (m: string) => {
    console.log(m);
    appendFileSync(join(out, 'log.txt'), `${new Date().toISOString()} ${m}\n`);
  };
  const t0 = performance.now();
  const lap = () => ((performance.now() - t0) / 1000).toFixed(1);
  const t = new SkewbyTables();
  const model = t.model;
  const rng = mulberry32(SEED);

  // -- scrambles by the simulator's engine, replayed on the tables (their poses become part of the tables) ---------
  const scrambles: Array<{ seed: number; text: string; moves: Array<[number, number, number]>; final: number[] }> = [];
  const axisIndex = new Map<string, number>([...EDGES, ...CORNERS].map((n, i) => [n, i]));
  for (let k = 0; k < SCRAMBLES; k++) {
    const seed = 2026 + k;
    const sc = generateScramble(model, mulberry32(seed));
    let s = t.home();
    const eng = SkewbyState.solved(model);
    const moves: Array<[number, number, number]> = [];
    for (const m of sc.turns) {
      const a = axisIndex.get(m.turn)!;
      const id = t.turnId(a, m.c, m.s);
      s = t.apply(s, id);
      eng.apply(m);
      moves.push([a, m.c, m.s]);
    }
    for (let i = 0; i < t.pieces; i++) {
      if (t.poseId(model.pieces[i].shape, eng.matrix(i)) !== s[i]) throw new Error(`scramble ${seed}: piece ${i} is not where the engine put it`);
    }
    scrambles.push({ seed, text: sc.text, moves, final: Array.from(s) });
  }
  log(`scrambles (${lap()} s): ${SCRAMBLES} replayed; ${t.poseCount} poses, ${t.turns.length} turns`);

  // -- breadth-first search over shapes, then random walks -------------------------------------------------------------
  let frontier = [t.home()];
  const seen = new Set<string>([t.shapeKey(frontier[0])]);
  for (let d = 1; d <= SEED_DEPTH; d++) {
    const next: Int32Array[] = [];
    for (const s of frontier) {
      for (let ti = 0; ti < NTOK; ti++) {
        const k = t.resolve(s, ti);
        if (k < 0) continue;
        const n = t.apply(s, k);
        const key = t.shapeKey(n);
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(n);
      }
    }
    frontier = next;
    log(`  seed search depth ${d} (${lap()} s): ${next.length} new shapes; ${t.poseCount} poses, ${t.turns.length} turns`);
  }
  for (let w = 0; w < SEED_WALKS; w++) {
    let s = t.home();
    const L = 1 + Math.floor(rng() * WALK_LEN);
    for (let step = 0; step < L; step++) {
      const k = t.resolve(s, Math.floor(rng() * NTOK));
      if (k >= 0) s = t.apply(s, k);
    }
    if ((w + 1) % 250 === 0) log(`  seed walks ${w + 1} (${lap()} s): ${t.poseCount} poses, ${t.turns.length} turns`);
  }

  // -- check set: states from walks (their poses join the tables before it is closed) ---------------------------------
  const cs = new Int32Array(CHECK_STATES * t.pieces);
  const cnTok = new Int32Array(CHECK_STATES * 2).fill(-1);
  const cn = new Int32Array(CHECK_STATES * 2 * t.pieces).fill(-1);
  const cnTurn = new Int32Array(CHECK_STATES * 2).fill(-1);
  let n = 0;
  const per = 10;
  while (n < CHECK_STATES) {
    let s = t.home();
    const L = 1 + Math.floor(rng() * WALK_LEN);
    for (let step = 0; step < L && n < CHECK_STATES; step++) {
      const k = t.resolve(s, Math.floor(rng() * NTOK));
      if (k >= 0) s = t.apply(s, k);
      if (step % Math.max(1, Math.floor(L / per)) === 0) {
        cs.set(s, n * t.pieces);
        for (let q = 0; q < 2; q++) {
          const ti = Math.floor(rng() * NTOK);
          const kk = t.resolve(s, ti);
          if (kk < 0) continue;
          cnTok[n * 2 + q] = ti;
          cnTurn[n * 2 + q] = kk;
          cn.set(t.apply(s, kk), (n * 2 + q) * t.pieces);
        }
        n++;
      }
    }
  }
  log(`check set walked (${lap()} s): ${n} states`);

  // -- every turn any pose can stop at, and every inverse ------------------------------------------------------------
  const X = t.poseCount;
  for (let x = 0; x < X; x++) for (let a = 0; a < NAX; a++) if (t.side(x, a) === 1) t.cands(x, a);
  for (let k = 0; k < t.turns.length; k++) t.inverseTurn(k);
  const T = t.turns.length;
  log(`closed (${lap()} s): ${X} poses, ${T} turns`);

  // -- arrays --------------------------------------------------------------------------------------------------------
  const cat = new Int8Array(X * NAX);
  for (let x = 0; x < X; x++) for (let a = 0; a < NAX; a++) cat[x * NAX + a] = t.cat(x, a);
  // For every axis, every (turn, target) that some pose has as a candidate is a column; every pose that turns with the
  // axis gets a row for it (the other turning poses matter too: they must be clear of the target cut at the stop).
  const rows: number[] = [];
  const columns: Array<Set<number>> = Array.from({ length: NAX }, () => new Set<number>());
  for (let x = 0; x < X; x++) {
    for (let a = 0; a < NAX; a++) {
      if (t.side(x, a) !== 1) continue;
      for (const c of t.cands(x, a)) for (const target of c.targets) columns[a].add(c.turn * NAX + target);
    }
  }
  for (let x = 0; x < X; x++) {
    for (let a = 0; a < NAX; a++) {
      if (t.side(x, a) !== 1) continue;
      const own = new Set<number>();
      for (const c of t.cands(x, a)) for (const target of c.targets) own.add(c.turn * NAX + target);
      for (const col of columns[a]) {
        const k = Math.floor(col / NAX);
        const target = col % NAX;
        rows.push(x, a, k, target, t.crossings(x, k)[target] | (own.has(col) ? 8 : 0));
      }
    }
  }
  const cand = Int32Array.from(rows);
  const apply = new Int32Array(X * T).fill(-1);
  let unknown = 0;
  let turning = 0;
  for (let x = 0; x < X; x++) {
    for (let k = 0; k < T; k++) {
      if (t.side(x, t.turns[k].axis) !== 1) continue;
      turning++;
      const y = t.applyKnown(x, k);
      apply[x * T + k] = y;
      if (y < 0) unknown++;
    }
  }
  log(`arrays (${lap()} s): ${cand.length / 5} candidate rows; ${unknown} of ${turning} turning (pose, turn) pairs lead outside the tables`);
  const ct = new Int32Array(n * NTOK);
  for (let q = 0; q < n; q++) {
    const s = cs.subarray(q * t.pieces, (q + 1) * t.pieces);
    for (let ti = 0; ti < NTOK; ti++) ct[q * NTOK + ti] = t.resolve(s, ti);
  }
  if (t.poseCount !== X || t.turns.length !== T) throw new Error('resolving the check set added poses or turns');
  log(`check set resolved (${lap()} s)`);


  // -- header --------------------------------------------------------------------------------------------------------
  const placementId = new Map<string, number>();
  const placements: Array<{ kind: number; key: string }> = [];
  const poseRecs = [];
  for (let x = 0; x < X; x++) {
    const key = t.placementKey(x);
    let p = placementId.get(key);
    if (p === undefined) {
      p = placements.length;
      placementId.set(key, p);
      placements.push({ kind: t.poseKind[x], key });
    }
    poseRecs.push({ kind: t.poseKind[x], placement: p, rotation: [...t.poseW[x]] });
  }
  const files: Record<string, { file: string; dtype: string; shape: number[]; sha256: string }> = {};
  const put = (name: string, file: string, arr: Int8Array | Int32Array, dtype: string, shape: number[]) => {
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    writeFileSync(join(out, file), bytes);
    files[name] = { file, dtype, shape, sha256: sha(bytes) };
  };
  put('cat', 'cat.i8', cat, '<i1', [X, NAX]);
  put('cand', 'cand.i32', cand, '<i4', [cand.length / 5, 5]);
  put('apply', 'apply.i32', apply, '<i4', [X, T]);
  put('check_states', 'check_states.i32', cs.subarray(0, n * t.pieces), '<i4', [n, t.pieces]);
  put('check_turn', 'check_turn.i32', ct.subarray(0, n * NTOK), '<i4', [n, NTOK]);
  put('check_next_token', 'check_next_token.i32', cnTok.subarray(0, n * 2), '<i4', [n, 2]);
  put('check_next_turn', 'check_next_turn.i32', cnTurn.subarray(0, n * 2), '<i4', [n, 2]);
  put('check_next', 'check_next.i32', cn.subarray(0, n * 2 * t.pieces), '<i4', [n, 2, t.pieces]);
  const turnKey = (k: number) => {
    const r = t.turns[k];
    return { axis: r.axis, c: r.c, s: r.s, theta: r.theta, degrees: (r.theta * 180) / Math.PI, inverse: t.inverseTurn(k) };
  };
  const header = {
    format: FORMAT,
    name: 'skewby_copter_plus',
    variant: 'skewby-copter-plus',
    axes: [...EDGES, ...CORNERS].map((name) => ({ name, edge: isEdge(name) })),
    tokens: TOKENS.map((k) => ({ axis: k.axis, kind: k.kind, name: k.name })),
    turns: Array.from({ length: t.turns.length }, (_, k) => turnKey(k)),
    full_turns: t.fullTurn,
    kinds: model.shapes.map((s) => ({ name: s.kind, stickers: s.stickerFaces })),
    poses: poseRecs,
    placements: placements.map((p) => ({ kind: p.kind })),
    pieces: model.pieces.map((p, i) => ({ id: i, kind: p.shape, home_pose: t.homePose[i], colours: p.stickers.map((s) => s.color) })),
    seeds: { depth: SEED_DEPTH, walks: SEED_WALKS, walk_len: WALK_LEN, scrambles: SCRAMBLES, seed: SEED },
    unknown_turn_pairs: unknown,
    arrays: files,
  };
  writeFileSync(join(out, 'header.json'), JSON.stringify(header) + '\n');
  writeFileSync(join(out, 'scrambles.json'), JSON.stringify({ format: 'skewby-scrambles/1', scrambles }) + '\n');
  log(`written to ${out} (${lap()} s): ${X} poses, ${placements.length} placements, ${T} turns, ${NTOK} tokens`);
  expect(unknown).toBeGreaterThanOrEqual(0);
});
