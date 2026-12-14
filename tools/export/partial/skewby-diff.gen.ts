/**
 * Differential test of the memoised Skewby resolver (skewby.ts) against the unmodified engine
 * (src/skewbycopter): random-walk states (a pose per piece); every token of every sampled state is resolved by
 * both, and the turns must be the same exact rotation (or both blocked).
 *
 * Run: DIFF=1 STATES=300 WALK=600 npx vitest run --config tools/export/partial/vitest.config.ts skewby-diff
 */
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { mulberry32 } from '../../../src/puzzle/moves';
import { mat3Mul, mat3Transpose } from '../../../src/puzzle/vec';
import { resolveTurn } from '../../../src/skewbycopter/notation';
import { SkewbyState } from '../../../src/skewbycopter/state';
import { AXIS_NAMES, SkewbyTables, TOKENS } from './skewby';

const out = join(__dirname, '..', 'out', 'partial', 'skewby-copter-plus');
mkdirSync(out, { recursive: true });
const log = (m: string) => {
  console.log(m);
  appendFileSync(join(out, 'diff.log'), `${new Date().toISOString()} ${m}\n`);
};

export function toEngine(t: SkewbyTables, s: Int32Array): SkewbyState {
  const orient = new Int32Array(t.pieces);
  for (let i = 0; i < t.pieces; i++) orient[i] = t.model.table.intern(mat3Mul(t.poseW[s[i]], mat3Transpose(t.model.pieces[i].home)));
  return new SkewbyState(t.model, orient);
}

it.skipIf(!process.env.DIFF)('memoised resolver equals the engine', () => {
  const t = new SkewbyTables();
  const rng = mulberry32(Number(process.env.SEED ?? 77));
  const states = Number(process.env.STATES ?? 300);
  const walk = Number(process.env.WALK ?? 600);
  const every = Math.max(1, Math.floor(walk / Math.max(1, Math.floor(states / Math.max(1, Number(process.env.WALKS ?? 10))))));
  let checked = 0;
  let tokensChecked = 0;
  let legal = 0;
  let bad = 0;
  const t0 = performance.now();
  for (let w = 0; w < Number(process.env.WALKS ?? 10) && checked < states; w++) {
    let s = t.home();
    for (let step = 0; step < walk && checked < states; step++) {
      if (step % every === 0) {
        const eng = toEngine(t, s);
        for (let ti = 0; ti < TOKENS.length; ti++) {
          const tok = TOKENS[ti];
          const mine = t.resolve(s, ti);
          const r = resolveTurn(eng, { turn: AXIS_NAMES[tok.axis], dir: tok.kind % 2 === 0 ? 1 : -1, to: tok.kind >= 2 ? 'full' : 'stop' });
          const theirs = r.ok ? t.turnId(tok.axis, r.turn.c, r.turn.s) : -1;
          tokensChecked++;
          if (theirs >= 0) legal++;
          if (mine !== theirs) {
            bad++;
            if (bad <= 5) log(`MISMATCH state ${checked} token ${tok.name}: mine ${mine} (${mine >= 0 ? (t.turns[mine].theta * 180 / Math.PI).toFixed(2) : 'blocked'}) engine ${theirs} (${theirs >= 0 ? (t.turns[theirs].theta * 180 / Math.PI).toFixed(2) : 'blocked'})`);
          }
        }
        checked++;
      }
      const ti = Math.floor(rng() * TOKENS.length);
      const k = t.resolve(s, ti);
      if (k >= 0) s = t.apply(s, k);
    }
  }
  log(`${checked} states, ${tokensChecked} tokens (${legal} legal), ${bad} mismatches; ${t.poseCount} poses, ${t.turns.length} turns (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
  expect(bad).toBe(0);
});
