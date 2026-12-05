/**
 * Fact tables for a batched legality oracle of the Curvy Copter and the Curvy Copter Plus
 * (Cube_Solving_Pipeline, puzzles/curvy/oracle.py there).
 *
 * The Plus has too many shapes to list them all (docs/bandaged.md there, section 5), so the pipeline cannot
 * read legality off a shape graph. But every question the engine asks to resolve a turn is about one piece's
 * pose, or one pair of poses (see curvy.ts):
 *   - the partition category of a piece about an axis's cut (turns with it or not, straddles, deeply);
 *   - the stop candidates of a turning piece (a turn that lines one of its cone axes up with another edge's cut);
 *   - the unlock probes: does a turning piece cross another edge's cut at a candidate stop, just before or just
 *     after it;
 *   - the swept collisions: does a deep straddler hit one other piece somewhere along a turn.
 * There are few poses, so this file answers every such question once, for every pose of every placement that
 * play reaches (a breadth-first search to SEED_DEPTH plus SEED_WALKS random walks: see `seedPoses`), and writes
 * the answers as tables. The pipeline composes them the way `resolveWith`, `firstUnlock` and `sweepOk` do, for
 * many states at once. A move that would take a piece to a pose outside the tables is marked unknown, and the
 * pipeline's oracle refuses it rather than guess; the check set's walks must never meet one.
 *
 * The facts are per pose, not per placement: a flipped edge or a twisted corner in a slot is a pose of its own,
 * because a piece's orientation in its slot can decide whether a turn is blocked (on the Plus, some collisions and
 * some cut crossings differ between the twists of one placement). They come from the memoised resolver's own
 * functions (curvy.ts), which key every fact by the actual pose and which differential.gen.ts checks against the
 * unmodified engine.
 *
 * A check set is written too: states from random walks (a pose per piece), with every token's resolution (the
 * fixed move or blocked) and every axis's turning pieces, from the memoised resolver; the first ENGINE_STATES of
 * them are also resolved here by the unmodified engine (`resolveTurn`), and any difference aborts the export.
 *
 * Run (Git Bash; one variant per run):
 *   FACTS=1 VARIANT=curvy-copter-plus npx vitest run --config tools/export/partial/vitest.config.ts facts
 * Options: CHECK_STATES (default 20000), ENGINE_STATES (300), MAX_PROPOSALS (1200, the longest walk, in tokens
 * proposed), SAMPLES_PER_WALK (10), SEED; DRY_RUN=1 stops after counting the collision questions;
 * PAIRS_ONLY=1 AXES=<a,b> PAIRS_DIR=<dir> asks those axes' collisions only and writes them, PAIRS_FROM=<dir> reads
 * them back (to split the slow part over processes).
 * Output: tools/export/out/partial/<variant>/facts/, or EXPORT_DIR. Format curvy-facts/2: header.json plus
 * little-endian arrays (shapes and sha256 in the header).
 */
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { EDGES, EDGE_AXIS } from '../../../src/curvy/geometry';
import { resolveTurn } from '../../../src/curvy/notation';
import { rotation } from '../../../src/curvy/orient';
import { CurvyState } from '../../../src/curvy/state';
import { mulberry32 } from '../../../src/puzzle/moves';
import { mat3Mul, mat3Transpose } from '../../../src/puzzle/vec';
import { ALL_TOKENS, CATEGORY, CurvyTables, type CurvyVariant, STOP_PROBE, VARIANTS, tokenName } from './curvy';
import * as X from './exact';

const FORMAT = 'curvy-facts/2';
const NAX = EDGES.length;
const NTOK = ALL_TOKENS.length;
const TWO_PI = 2 * Math.PI;
const { MOVING, DEEP } = CATEGORY;

const CHECK_STATES = Number(process.env.CHECK_STATES ?? 20_000);
const ENGINE_STATES = Number(process.env.ENGINE_STATES ?? 300);
const MAX_PROPOSALS = Number(process.env.MAX_PROPOSALS ?? 1200);
const SAMPLES_PER_WALK = Number(process.env.SAMPLES_PER_WALK ?? 10);
const SEED = Number(process.env.SEED ?? 20261203);
const SEED_DEPTH = Number(process.env.SEED_DEPTH ?? 5);
const SEED_WALKS = Number(process.env.SEED_WALKS ?? 2000);

/** A candidate's angle as `firstUnlock` normalises it for a direction (+1: clockwise, negative angles). */
function normalised(raw: number, dir: 1 | -1): number {
  if (dir > 0) return raw < -1e-9 ? raw : raw - TWO_PI;
  return raw > 1e-9 ? raw : raw + TWO_PI;
}

/** `firstUnlock` skips a candidate that would turn a whole revolution. */
const usable = (angle: number) => Math.abs(angle) < TWO_PI - 1e-9;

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

function sha(buf: Uint8Array): string {
  return createHash('sha256').update(buf).digest('hex');
}

/**
 * The poses that play reaches: every state of a breadth-first search over shapes to SEED_DEPTH, and every state
 * along SEED_WALKS random walks (each step proposes one of the 36 tokens; a blocked one leaves the state as it
 * is). Applying every turn to every pose instead does not close: it makes poses no state reaches (a piece turned
 * by stops that only other pieces' positions allow), whose exact entries need ever larger denominators.
 * So the tables are exact on every state made of these poses, and the oracle refuses a move that leaves them.
 */
function seedPoses(t: CurvyTables, rng: () => number, log: (msg: string) => void): { shapes: number; walks: number; moves: number } {
  for (let a = 0; a < NAX; a++) t.turnOf(a, -1, 0);
  const keyBuf = new Int32Array(t.pieces);
  const keyOf = (s: Int32Array) => {
    t.key(s, keyBuf);
    return keyBuf.join(',');
  };
  let frontier = [t.home()];
  const seen = new Set<string>([keyOf(frontier[0])]);
  for (let d = 1; d <= SEED_DEPTH; d++) {
    const next: Int32Array[] = [];
    for (const s of frontier) {
      for (const succ of t.expand(s)) {
        const k = keyOf(succ.next);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push(succ.next);
      }
    }
    frontier = next;
    log(`  seed search depth ${d}: ${next.length} new shapes; ${t.xformCount} poses, ${t.placementCount} placements, ${t.turnCount} turns`);
  }
  let moves = 0;
  for (let w = 0; w < SEED_WALKS; w++) {
    let s = t.home();
    const L = 1 + Math.floor(rng() * MAX_PROPOSALS);
    for (let step = 0; step < L; step++) {
      const ti = Math.floor(rng() * NTOK);
      const r = t.resolve(s, Math.floor(ti / 3), ti % 3);
      if (!r) continue;
      s = t.apply(s, r.moving, r.turn);
      moves++;
    }
    if ((w + 1) % 500 === 0) log(`  seed walks ${w + 1}: ${t.xformCount} poses, ${t.placementCount} placements, ${t.turnCount} turns`);
  }
  return { shapes: seen.size, walks: SEED_WALKS, moves };
}

/** The unmodified engine's state for a state of the tables (a pose per piece), on the app's own model. */
function toEngine(t: CurvyTables, s: Int32Array): CurvyState {
  const model = t.model;
  const orient = new Int32Array(t.pieces);
  for (let i = 0; i < t.pieces; i++) {
    orient[i] = model.table.intern(mat3Mul(X.toFloat(t.xfMat[s[i]]), mat3Transpose(model.pieces[i].home)));
  }
  return new CurvyState(model, orient);
}

function exportFacts(variant: CurvyVariant): void {
  const meta = VARIANTS[variant];
  const out = process.env.EXPORT_DIR ?? join(__dirname, '..', 'out', 'partial', variant, 'facts');
  mkdirSync(out, { recursive: true });
  for (const f of ['header.json', 'log.txt']) rmSync(join(out, f), { force: true });
  const logFile = join(out, 'log.txt');
  const log = (msg: string) => {
    console.log(msg);
    appendFileSync(logFile, `${new Date().toISOString()} ${msg}\n`);
  };
  const t0 = performance.now();
  const lap = () => ((performance.now() - t0) / 1000).toFixed(1);
  const t = new CurvyTables(variant);
  if (t.rule !== 'engine') throw new Error("the facts use the engine's own rules only");
  log(`${meta.title}: ${t.pieces} pieces; symmetries per kind ${t.sym.map((s) => s.length).join(', ')}`);

  // -- poses, placements, turns ---------------------------------------------------------------------------
  // The poses are every symmetric representative of every placement play reaches: a flipped edge or a twisted
  // corner in a slot is a pose of its own, and every fact below is the engine's answer for that exact pose.
  const rng = mulberry32(SEED + (variant === 'curvy-copter' ? 0 : 1));
  const seeded = seedPoses(t, rng, log);
  const P = t.placementCount;
  for (let p = 0; p < P; p++) {
    const any = t.plReps[p].find((x) => x >= 0);
    if (any === undefined) throw new Error(`placement ${p} has no pose`);
    t.repsOf(any);
  }
  const XF = t.xformCount;
  // every turn any pose can stop at, and every turn's inverse (the exact reverse, for undo)
  for (let x = 0; x < XF; x++) for (let a = 0; a < NAX; a++) if (t.catOf(x, a) & MOVING) t.candsOf(x, a);
  for (let k = 0; k < t.turnCount; k++) t.inverseTurn(k);
  const T = t.turnCount;
  if (t.placementCount !== P || t.xformCount !== XF) throw new Error('listing the candidates made new poses');
  log(`seeded (${lap()} s): ${seeded.shapes} shapes to depth ${SEED_DEPTH}, ${seeded.walks} walks of ${seeded.moves} moves; ${XF} poses, ${P} placements, ${T} turns`);

  const axisTurns: number[][] = Array.from({ length: NAX }, () => []);
  for (let k = 0; k < T; k++) axisTurns[t.turnAxis[k]].push(k);
  for (const list of axisTurns) {
    list.sort((a, b) => {
      const da = Math.abs(t.turnAngle(a));
      const db = Math.abs(t.turnAngle(b));
      if (Math.abs(da - db) > 1e-9) return da - db;
      return t.turnAngle(a) - t.turnAngle(b); // clockwise (negative) first
    });
  }
  const TA = Math.max(...axisTurns.map((l) => l.length));
  const local = new Int32Array(T);
  axisTurns.forEach((l) => l.forEach((k, i) => (local[k] = i)));
  const half = axisTurns.map((l, a) => {
    const k = t.findTurn(a, -1, 0);
    if (k < 0) throw new Error(`no half turn on axis ${EDGES[a]}`);
    return local[k];
  });
  // angle[a][tl][d]: the signed angle turned for direction d (0: '+', dir +1; 1: '-', dir -1)
  const angle = axisTurns.map((l) => l.map((k) => [normalised(t.turnAngle(k), 1), normalised(t.turnAngle(k), -1)]));

  // -- categories ------------------------------------------------------------------------------------------
  const cat = new Int8Array(XF * NAX);
  for (let x = 0; x < XF; x++) for (let a = 0; a < NAX; a++) cat[x * NAX + a] = t.catOf(x, a);
  const isMoving = (x: number, a: number) => (cat[x * NAX + a] & MOVING) !== 0;

  // -- stop candidates -----------------------------------------------------------------------------------------
  const W = TA * NAX; // per (pose, axis): one entry per (local turn, other edge)
  const cand = new Uint8Array(XF * NAX * W);
  const rawMismatch = { count: 0, examples: [] as unknown[] };
  for (let x = 0; x < XF; x++) {
    for (let a = 0; a < NAX; a++) {
      if (!isMoving(x, a)) continue;
      for (const c of t.candsOf(x, a)) {
        if (t.turnAxis[c.turn] !== a) throw new Error('a stop candidate turns another axis');
        cand[(x * NAX + a) * W + local[c.turn] * NAX + c.e] = 1;
        for (const dir of [1, -1] as const) {
          const mine = normalised(c.raw, dir);
          const theirs = normalised(t.turnAngle(c.turn), dir);
          if (usable(mine) !== usable(theirs) || (usable(mine) && Math.abs(mine - theirs) > 1e-9)) {
            rawMismatch.count++;
            if (rawMismatch.examples.length < 20) rawMismatch.examples.push({ pose: x, axis: EDGES[a], raw: c.raw, turn: t.turnAngle(c.turn), dir });
          }
        }
      }
    }
  }
  if (rawMismatch.count) throw new Error(`a candidate's own angle differs from its turn's: ${JSON.stringify(rawMismatch.examples.slice(0, 3))}`);
  log(`categories and candidates (${lap()} s)`);

  // -- unlock probes: bit 0 at the stop, bit 1 just past it (+STOP_PROBE), bit 2 just short (-STOP_PROBE) ---------
  const probe = new Uint8Array(XF * NAX * W);
  const unionSizes: number[] = [];
  for (let a = 0; a < NAX; a++) {
    const ax = EDGE_AXIS[EDGES[a]];
    const union = new Set<number>();
    for (let x = 0; x < XF; x++) {
      if (!isMoving(x, a)) continue;
      const base = (x * NAX + a) * W;
      for (let w = 0; w < W; w++) if (cand[base + w]) union.add(w);
    }
    unionSizes.push(union.size);
    for (const w of union) {
      const tl = Math.floor(w / NAX);
      const e = w % NAX;
      const k = axisTurns[a][tl];
      const ang = angle[a][tl][0];
      const rot = rotation(ax, t.turnC[k], t.turnS[k]);
      const past = rotation(ax, Math.cos(ang + STOP_PROBE), Math.sin(ang + STOP_PROBE));
      const short = rotation(ax, Math.cos(ang - STOP_PROBE), Math.sin(ang - STOP_PROBE));
      for (let x = 0; x < XF; x++) {
        if (!isMoving(x, a)) continue;
        probe[(x * NAX + a) * W + w] =
          (t.straddles(x, a, k, e, 0, rot) ? 1 : 0) | (t.straddles(x, a, k, e, 1, past) ? 2 : 0) | (t.straddles(x, a, k, e, 2, short) ? 4 : 0);
      }
    }
  }
  log(`unlock probes, candidate (turn, edge) pairs per axis ${unionSizes.join(' ')} (${lap()} s)`);

  // -- swept collisions -----------------------------------------------------------------------------------------
  // role 0: a deep straddler that stays, against a piece that turns; role 1: a deep straddler that turns, against
  // a piece that stays. Every turn of the axis in both directions (the half turn's two are -180 and +180). Each
  // question is the engine's sweep on exactly these two poses.
  // The work can be split over processes: PAIRS_ONLY=1 AXES=0,1 writes axis-<a>.json to PAIRS_DIR and stops;
  // PAIRS_FROM=<dir> then reads them instead of asking (after checking they were made on the same tables).
  const signature = sha(
    new TextEncoder().encode(
      JSON.stringify([
        FORMAT,
        Array.from({ length: XF }, (_, x) => [t.xfShape[x], X.key(t.xfMat[x])]),
        Array.from({ length: T }, (_, k) => [t.turnAxis[k], X.key(t.turnMat[k])]),
        Array.from(cat),
      ]),
    ),
  );
  const axesToAsk = (process.env.AXES ?? '').trim() ? process.env.AXES!.split(',').map(Number) : [...Array(NAX).keys()];
  const pairs: number[] = [];
  const questionsPerAxis: number[] = [];
  const deepPerAxis: number[] = [];
  const groups = (a: number) => {
    const deep: number[] = [];
    const turning: number[] = [];
    const staying: number[] = [];
    for (let x = 0; x < XF; x++) {
      if (cat[x * NAX + a] & DEEP) deep.push(x);
      (isMoving(x, a) ? turning : staying).push(x);
    }
    return { deep, turning, staying };
  };
  let pairCalls = 0;
  for (let a = 0; a < NAX; a++) {
    const { deep, turning, staying } = groups(a);
    deepPerAxis.push(deep.length);
    let questions = 0;
    for (let tl = 0; tl < axisTurns[a].length; tl++) {
      for (let d = 0; d < 2; d++) {
        if (!usable(angle[a][tl][d])) continue;
        for (const s of deep) questions += isMoving(s, a) ? staying.length : turning.length;
      }
    }
    questionsPerAxis.push(questions);
  }
  log(`swept collisions to ask: ${questionsPerAxis.reduce((x, y) => x + y, 0)} (per axis ${questionsPerAxis.join(' ')}; deep poses ${deepPerAxis.join(' ')})`);
  if (process.env.DRY_RUN === '1') return;
  const pairsDir = process.env.PAIRS_DIR ?? join(out, 'pairs');
  if (process.env.PAIRS_FROM) {
    for (let a = 0; a < NAX; a++) {
      const file = join(process.env.PAIRS_FROM, `axis-${a}.json`);
      const part = JSON.parse(readFileSync(file, 'utf8')) as { signature: string; axis: number; pairs: number[]; questions: number };
      if (part.signature !== signature || part.axis !== a) throw new Error(`${file} was made on other tables`);
      for (const v of part.pairs) pairs.push(v);
      pairCalls += part.questions;
    }
    log(`swept collisions read from ${process.env.PAIRS_FROM}: ${pairs.length / 6} collide of ${pairCalls} asked`);
  } else {
    for (const a of axesToAsk) {
      const { deep, turning, staying } = groups(a);
      const before = pairs.length;
      const asked0 = pairCalls;
      for (let tl = 0; tl < axisTurns[a].length; tl++) {
        for (let d = 0; d < 2; d++) {
          const ang = angle[a][tl][d];
          if (!usable(ang)) continue;
          for (const s of deep) {
            const role = isMoving(s, a) ? 1 : 0;
            for (const j of role === 0 ? turning : staying) {
              pairCalls++;
              if (t.collidesOnce(role, s, j, a, ang)) pairs.push(a, tl, d, role, s, j);
            }
          }
        }
      }
      log(`  axis ${EDGES[a]}: ${pairCalls - asked0} asked, ${(pairs.length - before) / 6} collide (${lap()} s)`);
      if (process.env.PAIRS_ONLY === '1') {
        mkdirSync(pairsDir, { recursive: true });
        const part = { signature, axis: a, questions: pairCalls - asked0, pairs: pairs.slice(before) };
        writeFileSync(join(pairsDir, `axis-${a}.json`), JSON.stringify(part) + '\n');
      }
    }
    if (process.env.PAIRS_ONLY === '1') {
      log(`pairs written to ${pairsDir}`);
      return;
    }
    if (axesToAsk.length !== NAX) throw new Error('AXES without PAIRS_ONLY=1 would write incomplete facts');
    log(`swept collisions: ${pairCalls} asked, ${pairs.length / 6} collide (${lap()} s)`);
  }

  // -- poses after each turn (-1: the turn takes the pose to one no seeded state has) ---------------------------
  const apply = new Int32Array(XF * T).fill(-1);
  let applyUnknown = 0;
  for (let k = 0; k < T; k++) {
    const a = t.turnAxis[k];
    const hit = new Uint8Array(XF);
    for (let x = 0; x < XF; x++) {
      if (!isMoving(x, a)) continue;
      let w: X.Exact;
      try {
        w = X.mul(t.turnMat[k], t.xfMat[x], () => 'apply');
      } catch {
        applyUnknown++;
        continue;
      }
      const x2 = t.findXform(t.xfShape[x], w);
      if (x2 < 0) {
        applyUnknown++;
        continue;
      }
      if (!isMoving(x2, a)) throw new Error(`turn ${k} takes turning pose ${x} to one that does not turn`);
      if (hit[x2]) throw new Error(`turn ${k}: two poses land on pose ${x2}`);
      hit[x2] = 1;
      apply[x * T + k] = x2;
    }
  }
  log(`poses after each turn: ${applyUnknown} turning entries lead outside the seeded poses`);
  if (t.xformCount !== XF || t.placementCount !== P || t.turnCount !== T) throw new Error('the facts made new poses or turns');
  log(`facts done (${lap()} s); memo ${JSON.stringify(t.memoSizes())}`);

  // -- check set -------------------------------------------------------------------------------------------------
  const N = t.pieces;
  const K = CHECK_STATES;
  const checkStates = new Int32Array(K * N);
  const checkTurn = new Int16Array(K * NTOK).fill(-1);
  const checkMoving = new Uint8Array(K * NAX * N);
  const checkNextToken = new Int16Array(K * 2).fill(-1);
  const checkNext = new Int32Array(K * 2 * N).fill(-1);
  const checkMade = new Int32Array(K);
  const turns = new Int16Array(NTOK);
  const moving: number[][] = [];
  const engine = { states: 0, tokens: 0, legal: 0, mismatches: 0, examples: [] as unknown[], ms: 0 };
  let walks = 0;
  let k = 0;
  const record = (s: Int32Array, made: number) => {
    checkStates.set(s, k * N);
    checkMade[k] = made;
    t.resolveAll(s, turns, moving);
    checkTurn.set(turns, k * NTOK);
    for (let a = 0; a < NAX; a++) for (const i of moving[a]) checkMoving[(k * NAX + a) * N + i] = 1;
    const legal: number[] = [];
    for (let ti = 0; ti < NTOK; ti++) if (turns[ti] >= 0) legal.push(ti);
    for (let q = 0; q < 2 && legal.length; q++) {
      const ti = legal[Math.floor(rng() * legal.length)];
      const next = t.apply(s, moving[Math.floor(ti / 3)], turns[ti]);
      checkNextToken[k * 2 + q] = ti;
      checkNext.set(next, (k * 2 + q) * N);
    }
    if (k < ENGINE_STATES) {
      const e0 = performance.now();
      const st = toEngine(t, s);
      for (let ti = 0; ti < NTOK; ti++) {
        const n = ALL_TOKENS[ti];
        const a = Math.floor(ti / 3);
        const want = resolveTurn(st, n);
        engine.tokens++;
        let bad = '';
        if (want.ok !== turns[ti] >= 0) bad = `engine ${want.ok ? 'allows' : 'blocks'} it, the resolver ${turns[ti] >= 0 ? 'allows' : 'blocks'} it`;
        else if (want.ok) {
          engine.legal++;
          const got = turns[ti];
          const gotAngle = ti % 3 === 2 ? null : normalised(t.turnAngle(got), ti % 3 === 0 ? 1 : -1);
          const wm = [...want.moving].sort((x, y) => x - y).join(',');
          const gm = [...moving[a]].sort((x, y) => x - y).join(',');
          if (t.findTurn(a, want.turn.c, want.turn.s) !== got) bad = 'different exact turn';
          else if (gotAngle !== null && Math.abs(gotAngle - want.turn.angle) > 1e-9) bad = `angle ${want.turn.angle} vs ${gotAngle}`;
          else if (wm !== gm) bad = `turning pieces ${wm} vs ${gm}`;
        }
        if (bad) {
          engine.mismatches++;
          if (engine.examples.length < 30) engine.examples.push({ state: k, token: tokenName(n), problem: bad });
        }
      }
      engine.states++;
      engine.ms += performance.now() - e0;
    }
    k++;
  };
  while (k < K) {
    let s = t.home();
    const L = 1 + Math.floor(rng() * MAX_PROPOSALS);
    const rate = SAMPLES_PER_WALK / L;
    let made = 0;
    for (let step = 0; step < L && k < K; step++) {
      const ti = Math.floor(rng() * NTOK);
      const r = t.resolve(s, Math.floor(ti / 3), ti % 3);
      if (r) {
        s = t.apply(s, r.moving, r.turn);
        made++;
      }
      if (step === L - 1 || rng() < rate) record(s, made);
    }
    walks++;
  }
  if (t.xformCount !== XF || t.placementCount !== P || t.turnCount !== T) {
    throw new Error(`the walks reached poses or turns outside the closure (${t.xformCount} poses, ${t.placementCount} placements, ${t.turnCount} turns)`);
  }
  log(
    `check set: ${K} states from ${walks} walks; engine compared on ${engine.states} states, ${engine.tokens} tokens ` +
      `(${engine.legal} legal): ${engine.mismatches} mismatches, ${(engine.ms / Math.max(1, engine.tokens)).toFixed(2)} ms per token (${lap()} s)`,
  );

  // -- write ------------------------------------------------------------------------------------------------------
  const arrays: Record<string, { file: string; dtype: string; shape: number[]; sha256: string }> = {};
  const write = (name: string, file: string, dtype: string, shape: number[], data: Int8Array | Uint8Array | Int16Array | Int32Array) => {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    writeFileSync(join(out, file), bytes);
    arrays[name] = { file, dtype, shape, sha256: sha(bytes) };
  };
  write('cat', 'cat.i8', '|i1', [XF, NAX], cat);
  write('cand', 'cand.u8', '|u1', [XF, NAX, TA, NAX], cand);
  write('probe', 'probe.u8', '|u1', [XF, NAX, TA, NAX], probe);
  write('pairs', 'pairs.i32', '<i4', [pairs.length / 6, 6], Int32Array.from(pairs));
  write('apply', 'apply.i32', '<i4', [XF, T], apply);
  write('check_states', 'check_states.i32', '<i4', [K, N], checkStates);
  write('check_made', 'check_made.i32', '<i4', [K], checkMade);
  write('check_turn', 'check_turn.i16', '<i2', [K, NTOK], checkTurn);
  write('check_moving', 'check_moving.u8', '|u1', [K, NAX, N], checkMoving);
  write('check_next_token', 'check_next_token.i16', '<i2', [K, 2], checkNextToken);
  write('check_next', 'check_next.i32', '<i4', [K, 2, N], checkNext);

  const turnName = (k: number) => {
    const ang = t.turnAngle(k);
    const edge = EDGES[t.turnAxis[k]];
    return Math.abs(Math.abs(ang) - Math.PI) < 1e-9 ? edge : `${edge}${ang < 0 ? '+' : '-'}@${((Math.abs(ang) * 180) / Math.PI).toFixed(2)}`;
  };
  const names = Array.from({ length: T }, (_, k) => turnName(k));
  if (new Set(names).size !== T) throw new Error('two turns got the same name');
  const home = t.home();
  const source = { project: 'Cube_Modeling', ...gitInfo(), variant, model_variant: meta.model, exporter: 'tools/export/partial/facts.gen.ts', engine: t.engineConstants() };
  const header = {
    format: FORMAT,
    name: meta.name,
    title: meta.title,
    source,
    denominator: X.DEN,
    signature,
    categories: { moving: MOVING, straddle: CATEGORY.STRADDLE, deep: DEEP },
    tokens: ALL_TOKENS.map(tokenName),
    edges: [...EDGES],
    kinds: t.model.shapes.map((sh, q) => ({ name: sh.kind, stickers: sh.stickerFaces, symmetry: t.sym[q].length, sticker_permutation: t.symPerm[q] })),
    pieces: t.model.pieces.map((p, i) => ({ id: p.id, kind: p.shape, kind_name: p.kind, slot: p.slot, home_pose: home[i], home_placement: t.xfPl[home[i]] })),
    poses: Array.from({ length: XF }, (_, x) => ({ kind: t.xfShape[x], rotation: X.rows(t.xfMat[x]), placement: t.xfPl[x], twist: t.xfRep[x] })),
    placements: Array.from({ length: P }, (_, p) => ({ kind: t.plShape[p], rotation: X.rows(t.plMat[p]) })),
    turns: Array.from({ length: T }, (_, k) => ({
      name: names[k],
      axis: t.turnAxis[k],
      angle: (t.turnAngle(k) * 180) / Math.PI,
      cos: t.turnC[k],
      sin: t.turnS[k],
      rotation: X.rows(t.turnMat[k]),
      inverse: t.inverseTurn(k),
    })),
    axis_turns: axisTurns,
    axis_angles: angle,
    axis_half: half,
    counts: {
      pieces: N,
      poses: XF,
      placements: P,
      turns: T,
      turns_per_axis_max: TA,
      candidate_pairs_per_axis: unionSizes,
      deep_poses_per_axis: deepPerAxis,
      pair_questions: pairCalls,
      colliding_pairs: pairs.length / 6,
      check_states: K,
      check_walks: walks,
      seed_shapes: seeded.shapes,
      seed_depth: SEED_DEPTH,
      seed_walks: seeded.walks,
      seed_moves: seeded.moves,
      apply_unknown: applyUnknown,
    },
    engine_check: { ...engine, ms_per_token: engine.ms / Math.max(1, engine.tokens) },
    findings: { raw_angle_mismatch: rawMismatch.count },
    walk: { seed: SEED, max_proposals: MAX_PROPOSALS, samples_per_walk: SAMPLES_PER_WALK },
    memo: t.memoSizes(),
    seconds: (performance.now() - t0) / 1000,
    arrays,
  };
  writeFileSync(join(out, 'header.json'), JSON.stringify(header, null, 1) + '\n');
  log(`${meta.title}: facts written to ${out} (${lap()} s)`);
  expect(engine.mismatches, JSON.stringify(engine.examples.slice(0, 5))).toBe(0);
}


const variant = process.env.VARIANT as CurvyVariant | undefined;

it.skipIf(process.env.FACTS !== '1' || !variant)('exports the legality facts of a Curvy Copter variant for the batched oracle', () => {
  if (!variant || !(variant in VARIANTS)) throw new Error(`VARIANT must be one of ${Object.keys(VARIANTS).join(', ')}`);
  exportFacts(variant);
});
