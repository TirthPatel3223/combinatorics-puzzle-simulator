import { it } from 'vitest';
import { MIXUP_CATALOG } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import { mixing, neighboursOf } from '../../src/mixup/limcubeMasterMetrics';
import { mulberry32 } from '../../src/puzzle/moves';

/** How well plain random turns mix, as something to compare the scrambles with. */
it('measures random walks', () => {
  for (const spec of MIXUP_CATALOG.filter((s) => s.family === 'limcube-master')) {
    for (const len of [40, 80, 160, 1000]) {
      const seeds = len > 500 ? 6 : 20;
      const sum: number[][] = [];
      for (let seed = 1; seed <= seeds; seed++) {
        const s = MixupState.solved(spec), rng = mulberry32(seed * 7919);
        let last = '';
        for (let i = 0; i < len; ) {
          const sl = s.slices[Math.floor(rng() * s.slices.length)];
          if (sl.id === last || !s.tryTurn(sl.id, 1 + Math.floor(rng() * (sl.stepOrder - 1)))) continue;
          last = sl.id; i++;
        }
        const m = mixing(s);
        sum.push([m.joined, m.joinedMiddle, m.chunk, m.calmestFace]);
      }
      const col = (k: number) => { const v = sum.map((x) => x[k]).sort((a, b) => a - b); return `${(v.reduce((a, b) => a + b) / v.length).toFixed(3)} (max ${v.at(-1)!.toFixed(3)})`; };
      console.log(spec.shortName, len, 'pairs', neighboursOf(MixupState.solved(spec)).length, 'joined', col(0), 'middle', col(1), 'chunk', col(2), 'calmest', col(3));
    }
  }
});
