import { appendFileSync, rmSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { PYRA_IDS } from '../../src/tetra/ids';
import { measure } from '../../src/tetra/mixing';
import { tetraModel } from '../../src/tetra/pieces';
import { defaultScramble, generateScramble } from '../../src/tetra/scramble';
import { TetraState } from '../../src/tetra/state';
const OUT = `fit-out/tetra/mix${process.env.LANE ?? ''}.txt`;
beforeAll(() => rmSync(OUT, { force: true }));
it.each(PYRA_IDS.filter((x) => new RegExp(process.env.ONLY ?? '').test(x)))('%s', (id) => {
  const model = tetraModel(id);
  const s = TetraState.solved(model);
  const free = s.freeGrips();
  let line = `${id}: pieces ${model.surface} tiles ${model.tileCount} grips ${model.grips.length} free ${free.length} blocked ${model.grips.filter((g) => !free.includes(g.index)).map((g) => g.id + ':' + s.check(g.index).blockers.length).join(',')}`;
  const g = model.grips[free[0] ?? 0];
  if (g.jumbles) line += ` stops ${g.id} ${s.stops(g.index, 1).map((x) => ((x.angle * 180) / Math.PI).toFixed(1)).join(' ')} / ${s.stops(g.index, -1).map((x) => ((x.angle * 180) / Math.PI).toFixed(1)).join(' ')}`;
  try {
    const t0 = performance.now();
    const runs = [1, 2, 3, 4, 5, 6].map((seed) => { const r = generateScramble(model, seed, defaultScramble(model)); return { m: measure(r.state), n: r.turns.length, out: r.state.protruding() }; });
    const mean = (f: (r: (typeof runs)[number]) => number) => (runs.reduce((a, r) => a + f(r), 0) / runs.length).toFixed(3);
    line += ` | scramble ${runs.map((r) => r.n).join()} together ${mean((r) => r.m.together)} chunk ${mean((r) => r.m.chunk)} worst ${runs[0].m.worstPair.kind} ${mean((r) => r.m.worstPair.share)} calm ${mean((r) => r.m.calmestFace)} out ${mean((r) => r.out)} ${((performance.now() - t0) / 6).toFixed(0)} ms`;
  } catch (e) { line += ` | ${(e as Error).message}`; }
  appendFileSync(OUT, line + '\n');
}, 60000);
