/**
 * Exploration of the MF8 Skewby Copter Plus engine (src/skewbycopter) for the Cube_Solving_Pipeline: a
 * breadth-first search over states with the unmodified engine, to count poses (a piece shape at an exact world
 * transform), shapes (the multiset of poses) and legal tokens per depth, and to check the user's property (the
 * exact reverse of a legal move is legal, and is one of the tokens at the new state).
 *
 * Tokens per turn: dir +/-1 times {next stop, full turn}, deduplicated by the exact turn they resolve to.
 *
 * Run: EXPLORE=1 DEPTH=3 UNDO_EVERY=7 npx vitest run --config tools/export/partial/vitest.config.ts skewby-explore
 * Progress is appended to tools/export/out/partial/skewby-copter-plus/explore.log.
 */
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { mulberry32 } from '../../../src/puzzle/moves';
import { TURNS } from '../../../src/skewbycopter/geometry';
import { invertTurn, resolveTurn, type AppliedTurn } from '../../../src/skewbycopter/notation';
import { buildModel } from '../../../src/skewbycopter/pieces';
import { SkewbyState } from '../../../src/skewbycopter/state';

const DEPTH = Number(process.env.DEPTH ?? 3);
const UNDO_EVERY = Number(process.env.UNDO_EVERY ?? 7);
const model = buildModel();
const out = join(__dirname, '..', 'out', 'partial', 'skewby-copter-plus');
mkdirSync(out, { recursive: true });
const logFile = join(out, 'explore.log');
const log = (m: string) => {
  console.log(m);
  appendFileSync(logFile, `${new Date().toISOString()} ${m}\n`);
};

function tokens(state: SkewbyState): AppliedTurn[] {
  const res: AppliedTurn[] = [];
  for (const turn of TURNS) {
    if (!state.canTurn(turn)) continue;
    const seen = new Set<string>();
    for (const dir of [1, -1] as const) {
      for (const to of ['stop', 'full'] as const) {
        const r = resolveTurn(state, { turn, dir, to });
        if (!r.ok) continue;
        const key = `${Math.round(r.turn.c * 1e6)},${Math.round(r.turn.s * 1e6)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        res.push(r.turn);
      }
    }
  }
  return res;
}

const keyOf = (s: SkewbyState) => s.orient.join(',');
const poseIds = new Map<string, number>();
/** Pose id: the piece's shape and its world transform. */
function pose(s: SkewbyState, i: number): number {
  const m = s.matrix(i);
  let k = `${model.pieces[i].shape}:`;
  for (let j = 0; j < 9; j++) k += Math.round(m[j] * 1e6) + ',';
  let id = poseIds.get(k);
  if (id === undefined) {
    id = poseIds.size;
    poseIds.set(k, id);
  }
  return id;
}
const shapeKey = (s: SkewbyState) => model.pieces.map((_, i) => pose(s, i)).sort((a, b) => a - b).join(',');

it.skipIf(!process.env.WALKS)('random walks: do the poses saturate?', () => {
  const rng = mulberry32(Number(process.env.SEED ?? 5));
  const walks = Number(process.env.WALKS);
  const len = Number(process.env.LEN ?? 400);
  const t0 = performance.now();
  const kinds = model.shapes.length;
  for (let w = 0; w < walks; w++) {
    let s = SkewbyState.solved(model);
    for (let step = 0; step < len; step++) {
      const toks = tokens(s);
      if (!toks.length) break;
      s.apply(toks[Math.floor(rng() * toks.length)]);
      for (let i = 0; i < model.pieces.length; i += 1) pose(s, i);
    }
    if ((w + 1) % 20 === 0) log(`walk ${w + 1}/${walks}: ${poseIds.size} poses, orientations ${model.table.size}, ${kinds} kinds, free now ${s.freeTurns().length}, cube shape ${s.isCubeShape()} (${((performance.now() - t0) / 1000).toFixed(0)} s)`);
  }
});

it.skipIf(!process.env.EXPLORE)('explores the Skewby Copter Plus', () => {
  const t0 = performance.now();
  const lap = () => ((performance.now() - t0) / 1000).toFixed(1);
  const home = SkewbyState.solved(model);
  let frontier = [home];
  const seen = new Set<string>([keyOf(home)]);
  const shapes = new Set<string>([shapeKey(home)]);
  let undoFail = 0;
  let undoTokenFail = 0;
  let undoChecked = 0;
  let counter = 0;
  const angles = new Map<number, number>();
  for (let d = 1; d <= DEPTH; d++) {
    const next: SkewbyState[] = [];
    let legalSum = 0;
    for (const s of frontier) {
      const toks = tokens(s);
      legalSum += toks.length;
      for (const t of toks) {
        const a = Math.round(((Math.abs(t.angle) * 180) / Math.PI) * 100) / 100;
        angles.set(a, (angles.get(a) ?? 0) + 1);
        const n = s.clone();
        n.apply(t);
        if (counter++ % UNDO_EVERY === 0) {
          undoChecked++;
          const inv = invertTurn(t);
          if (!n.turnCheck(inv.turn).ok) undoFail++;
          else if (!tokens(n).some((u) => u.turn === inv.turn && Math.abs(u.c - inv.c) < 1e-9 && Math.abs(u.s - inv.s) < 1e-9)) undoTokenFail++;
        }
        const k = keyOf(n);
        if (seen.has(k)) continue;
        seen.add(k);
        shapes.add(shapeKey(n));
        next.push(n);
      }
    }
    log(
      `depth ${d}: ${next.length} new states, mean legal tokens ${(legalSum / frontier.length).toFixed(2)}, ${shapes.size} shapes, ` +
        `${poseIds.size} poses, orientations ${model.table.size}, undo checked ${undoChecked} blocked ${undoFail} not-a-token ${undoTokenFail} (${lap()} s)`,
    );
    log('  angles ' + [...angles.entries()].sort((a, b) => a[0] - b[0]).map(([a, n]) => `${a}:${n}`).join(' '));
    frontier = next;
  }
  expect(counter).toBeGreaterThan(0);
});
