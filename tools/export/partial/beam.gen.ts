/**
 * Diagnosis only (not an export): can a beam search over shapes bring a scrambled Curvy Copter Plus back
 * into an exact ball around home, with the engine (the memoised resolver) as the legality oracle?
 *
 *   1. An exact breadth-first ball from solved, to BALL_DEPTH (default 8).
 *   2. SCRAMBLES walks of PROPOSALS proposals each, as the pipeline draws them: each proposal picks one of
 *      the fixed moves uniformly and a blocked proposal leaves the shape unchanged. The fixed moves are
 *      every exact turn that is legal somewhere in the ball, with its inverse.
 *   3. From each endpoint, a beam search for each width in BEAMS: every step expands every beam shape
 *      (all 36 tokens), drops shapes the search has already seen, and keeps the best B by score (ties by
 *      the order they were found). The score is puzzle-blind: the number of stickers not on a home position.
 *      It stops when a beam shape is in the ball (adding that shape's depth) or after MAX_STEPS steps.
 *
 *   BEAM=1 npx vitest run --config tools/export/partial/vitest.config.ts beam
 * Writes tools/export/out/partial/beam-curvy-copter-plus.json (or to EXPORT_DIR).
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { mulberry32 } from '../../../src/puzzle/moves';
import { ShapeIndex, hashKey, rss } from './bfs';
import { CurvyTables, type CurvyVariant, VARIANTS } from './curvy';

const OUT = process.env.EXPORT_DIR ?? join(__dirname, '..', 'out', 'partial');
const NTOK = 36;
const H = 0x811c9dc5;

it.skipIf(process.env.BEAM !== '1')('beam search from scrambles back into an exact ball', () => {
  const variant = (process.env.VARIANT ?? 'curvy-copter-plus') as CurvyVariant;
  if (!(variant in VARIANTS)) throw new Error(`unknown VARIANT ${variant}`);
  const ballDepth = Number(process.env.BALL_DEPTH ?? 8);
  const scrambles = Number(process.env.SCRAMBLES ?? 30);
  const proposals = Number(process.env.PROPOSALS ?? 40_000);
  const beams = (process.env.BEAMS ?? '100,1000').split(',').map(Number);
  const maxSteps = Number(process.env.MAX_STEPS ?? 300);
  const seed = Number(process.env.SEED ?? 20261121);
  mkdirSync(OUT, { recursive: true });
  const logFile = join(OUT, `beam-${variant}.log`);
  writeFileSync(logFile, '');
  const log = (m: string) => {
    console.log(m);
    appendFileSync(logFile, `${new Date().toISOString()} ${m}\n`);
  };
  const t0 = performance.now();
  const t = new CurvyTables(variant);
  const model = t.model;
  const P = t.pieces;
  const turns = new Int16Array(NTOK);
  const moving: number[][] = [];
  const key = new Int32Array(P);

  /** Distinct legal fixed moves of a state and where they lead. */
  const successors = (s: Int32Array): { turn: number; next: Int32Array }[] => {
    t.resolveAll(s, turns, moving);
    const out: { turn: number; next: Int32Array }[] = [];
    for (let k = 0; k < NTOK; k++) {
      const turn = turns[k];
      if (turn < 0 || out.some((x) => x.turn === turn)) continue;
      out.push({ turn, next: t.apply(s, moving[Math.floor(k / 3)], turn) });
    }
    return out;
  };

  // -- 1. the exact ball ------------------------------------------------------------------------------------
  const ball = new ShapeIndex(P);
  const depthOf: number[] = [];
  const home = t.home();
  t.key(home, key);
  ball.add(key, hashKey(key, H));
  depthOf.push(0);
  const legalTurns = new Set<number>();
  let frontier = [home];
  const ballRows: { depth: number; shapes: number; total: number }[] = [{ depth: 0, shapes: 1, total: 1 }];
  for (let depth = 1; depth <= ballDepth && frontier.length; depth++) {
    const next: Int32Array[] = [];
    for (const s of frontier) {
      for (const x of successors(s)) {
        legalTurns.add(x.turn);
        t.key(x.next, key);
        const h = hashKey(key, H);
        if (ball.find(key, h) >= 0) continue;
        ball.add(key, h);
        depthOf.push(depth);
        if (depth < ballDepth) next.push(x.next);
      }
    }
    ballRows.push({ depth, shapes: depthOf.length - ballRows[ballRows.length - 1].total, total: depthOf.length });
    log(`ball depth ${depth}: ${depthOf.length} shapes (${((performance.now() - t0) / 1000).toFixed(0)} s, ${rss().toFixed(2)} GB)`);
    frontier = next;
  }
  frontier = [];
  const ballSeconds = (performance.now() - t0) / 1000;
  const ballDepthOf = (s: Int32Array): number => {
    t.key(s, key);
    const id = ball.find(key, hashKey(key, H));
    return id < 0 ? -1 : depthOf[id];
  };

  // the fixed moves: every turn legal somewhere in the ball, and every inverse
  for (const m of [...legalTurns]) legalTurns.add(t.inverseTurn(m));
  const moves = [...legalTurns].sort((a, b) => a - b);

  // the score: stickers not on a home position (pieces at a placement that is not a home placement)
  const homePl = new Set<number>();
  for (let i = 0; i < P; i++) homePl.add(t.xfPl[home[i]]);
  const stickers = model.shapes.map((sh) => sh.stickerFaces.length);
  const score = (s: Int32Array): number => {
    let n = 0;
    for (let i = 0; i < P; i++) if (!homePl.has(t.xfPl[s[i]])) n += stickers[model.pieces[i].shape];
    return n;
  };
  // the score of every ball shape, from its key (placement ids), summarised per depth
  const plStickers = (pl: number) => stickers[t.plShape[pl]];
  const ballScores: { depth: number; min: number; mean: number; max: number }[] = [];
  {
    const acc = new Map<number, { min: number; sum: number; max: number; n: number }>();
    for (let id = 0; id < depthOf.length; id++) {
      let n = 0;
      for (let i = 0; i < P; i++) {
        const pl = ball.keys[id * P + i];
        if (!homePl.has(pl)) n += plStickers(pl);
      }
      const a = acc.get(depthOf[id]) ?? { min: Infinity, sum: 0, max: -Infinity, n: 0 };
      a.min = Math.min(a.min, n);
      a.max = Math.max(a.max, n);
      a.sum += n;
      a.n++;
      acc.set(depthOf[id], a);
    }
    for (const [depth, a] of [...acc.entries()].sort((x, y) => x[0] - y[0])) ballScores.push({ depth, min: a.min, mean: a.sum / a.n, max: a.max });
    log(`ball scores per depth: ${JSON.stringify(ballScores.map((r) => [r.depth, r.min, +r.mean.toFixed(1), r.max]))}`);
  }

  // -- 2. scrambles -------------------------------------------------------------------------------------------
  const ends: { state: Int32Array; made: number; depth: number; score: number }[] = [];
  const moveSet = new Set(moves);
  const outside = new Set<number>(); // legal turns met on the walks that are not among the proposals
  for (let k = 0; k < scrambles; k++) {
    const rng = mulberry32(seed + k);
    let s = home;
    let legal = new Map(successors(s).map((x) => [x.turn, x.next] as const));
    let made = 0;
    for (let p = 0; p < proposals; p++) {
      const m = moves[Math.floor(rng() * moves.length)];
      const nx = legal.get(m);
      if (!nx) continue;
      s = nx;
      made++;
      legal = new Map(successors(s).map((x) => [x.turn, x.next] as const));
      for (const m2 of legal.keys()) if (!moveSet.has(m2)) outside.add(m2);
    }
    ends.push({ state: s, made, depth: ballDepthOf(s), score: score(s) });
    log(`scramble ${k}: ${made} moves made of ${proposals} proposals; ball depth ${ends[k].depth < 0 ? `>${ballDepth}` : ends[k].depth}; score ${ends[k].score}`);
  }

  // -- 3. beam searches -----------------------------------------------------------------------------------------
  const results: Record<string, unknown>[] = [];
  for (const B of beams) {
    const runs: { ok: boolean; steps: number; total: number; expansions: number; seconds: number; reason?: string; best_score?: number; best_step?: number }[] = [];
    for (let k = 0; k < scrambles; k++) {
      const start = performance.now();
      const seen = new ShapeIndex(P);
      t.key(ends[k].state, key);
      seen.add(key, hashKey(key, H));
      let beam: { s: Int32Array; score: number; order: number }[] = [{ s: ends[k].state, score: ends[k].score, order: 0 }];
      let order = 1;
      let expansions = 0;
      let run: (typeof runs)[number] = { ok: false, steps: maxSteps, total: -1, expansions: 0, seconds: 0, reason: `no shape of the ball within ${maxSteps} steps` };
      let bestScore = ends[k].score;
      let bestStep = 0;
      const d0 = ends[k].depth;
      if (d0 >= 0) run = { ok: true, steps: 0, total: d0, expansions: 0, seconds: 0, reason: '' };
      for (let step = 1; !run.ok && step <= maxSteps; step++) {
        const cand: typeof beam = [];
        for (const b of beam) {
          expansions++;
          for (const x of successors(b.s)) {
            t.key(x.next, key);
            const h = hashKey(key, H);
            if (seen.find(key, h) >= 0) continue;
            seen.add(key, h);
            cand.push({ s: x.next, score: score(x.next), order: order++ });
          }
        }
        if (!cand.length) {
          run.reason = `the beam ran out of new shapes at step ${step}`;
          break;
        }
        cand.sort((a, b) => a.score - b.score || a.order - b.order);
        beam = cand.slice(0, B);
        if (beam[0].score < bestScore) {
          bestScore = beam[0].score;
          bestStep = step;
        }
        let best = -1;
        for (const b of beam) {
          const d = ballDepthOf(b.s);
          if (d >= 0 && (best < 0 || d < best)) best = d;
        }
        if (best >= 0) run = { ok: true, steps: step, total: step + best, expansions: 0, seconds: 0, reason: '' };
      }
      run.expansions = expansions;
      run.seconds = (performance.now() - start) / 1000;
      run.best_score = bestScore;
      run.best_step = bestStep;
      runs.push(run);
      log(`B=${B} scramble ${k}: ${run.ok ? `ball after ${run.steps} steps, ${run.total} to home` : `failed (${run.reason})`}; lowest score ${bestScore} at step ${bestStep}; ${expansions} expansions, ${run.seconds.toFixed(1)} s, ${rss().toFixed(2)} GB`);
    }
    const ok = runs.filter((r) => r.ok);
    const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
    results.push({
      beam: B,
      successes: ok.length,
      of: scrambles,
      steps_to_ball: { mean: mean(ok.map((r) => r.steps)), max: ok.length ? Math.max(...ok.map((r) => r.steps)) : null },
      total_to_home: { mean: mean(ok.map((r) => r.total)), max: ok.length ? Math.max(...ok.map((r) => r.total)) : null },
      seconds_per_scramble: mean(runs.map((r) => r.seconds)),
      expansions_per_scramble: mean(runs.map((r) => r.expansions)),
      runs,
    });
  }

  const report = {
    variant,
    ball: { depth: ballDepth, shapes: depthOf.length, per_depth: ballRows, scores_per_depth: ballScores, seconds: ballSeconds },
    fixed_moves: moves.length,
    turns_known: t.turnCount,
    legal_turns_met_outside_the_proposals: outside.size,
    scrambles: ends.map((e, k) => ({ scramble: k, proposals, moves_made: e.made, ball_depth: e.depth < 0 ? `>${ballDepth}` : e.depth, score: e.score })),
    beams: results,
    seconds: (performance.now() - t0) / 1000,
    peak_gb: rss(),
  };
  writeFileSync(join(OUT, `beam-${variant}.json`), JSON.stringify(report, null, 1) + '\n');
  log(JSON.stringify(results.map((r) => ({ ...r, runs: undefined }))));
});
