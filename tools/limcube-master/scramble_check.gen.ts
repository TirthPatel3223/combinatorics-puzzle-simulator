/**
 * How well the scrambles mix, over many seeds:  LIM_SEEDS=40 LIM_ONLY=vii npx vitest run -c tools/limcube-master/vitest.config.ts scramble_check
 */
import { it } from 'vitest';
import { getMixupSpec, MIXUP_CATALOG } from '../../src/mixup/catalog';
import { mixing } from '../../src/mixup/limcubeMasterMetrics';
import { scrambleLimCubeMaster } from '../../src/mixup/limcubeMasterScramble';
import { scrambleMixup } from '../../src/mixup/scramble';
import { MixupState } from '../../src/mixup/state';

const SEEDS = Number(process.env.LIM_SEEDS ?? 20);
const ONLY = process.env.LIM_ONLY?.split(',');

it('measures the scrambles', () => {
  for (const { id, shortName } of MIXUP_CATALOG.filter((s) => s.family === 'limcube-master' && (!ONLY || ONLY.includes(s.id.split('-').at(-1)!)))) {
    for (const [stage, run] of [
      ['before jumbling', (s: MixupState, seed: number) => scrambleLimCubeMaster(s, undefined, seed)],
      ['full scramble  ', (s: MixupState, seed: number) => scrambleMixup(s, undefined, seed)],
    ] as const) {
      const rows: number[][] = [];
      for (let k = 1; k <= SEEDS; k++) {
        const s = MixupState.solved(getMixupSpec(id));
        const t0 = performance.now();
        const moves = run(s, k * 7_368_787);
        const ms = performance.now() - t0;
        const m = mixing(s);
        rows.push([moves.length, m.joined, m.joinedMiddle, m.chunk, m.calmestFace, ms / 1000, s.legalSlices().length]);
      }
      const names = ['turns', 'joined', 'middle', 'chunk', 'calmest', 'seconds', 'free'];
      console.log(shortName, stage, names.map((n, i) => { const v = rows.map((r) => r[i]).sort((a, b) => a - b); const f = (x: number) => (i === 0 || i === 6 ? x.toFixed(0) : x.toFixed(3)); return `${n} ${f(v[0])}..${f(v[v.length >> 1])}..${f(v.at(-1)!)}`; }).join(' | '));
    }
  }
});
