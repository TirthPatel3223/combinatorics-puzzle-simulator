import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import type { SliceId } from '../../src/mixup/geometry';
import { sonMumMixing } from '../../src/mixup/sonmumScramble';
import { mulberry32 } from '../../src/puzzle/moves';

/** Random walks: does any cube-shaped state have a wing off its bar? */
it('cubic states with split wings in random walks', () => {
  const spec = getMixupSpec('son-mum-v2');
  const rng = mulberry32(Number(process.env.SEED ?? 3));
  const walks = Number(process.env.WALKS ?? 3000);
  const len = Number(process.env.LEN ?? 60);
  let nonCubicSplit = 0;
  const hits: string[] = [];
  for (let w = 0; w < walks && hits.length < 5; w++) {
    const s = MixupState.solved(spec);
    const path: string[] = [];
    for (let k = 0; k < len; k++) {
      const legal = s.slices.filter((x) => s.checkTurn(x.id, 1).ok);
      const pick = legal[Math.floor(rng() * legal.length)];
      const step = pick.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, -2, 3, -3, 4][Math.floor(rng() * 7)];
      if (!s.tryTurn(pick.id as SliceId, step)) continue;
      path.push(`${pick.id}${step}`);
      const m = sonMumMixing(s);
      if (m.wingsApart > 0) {
        if (m.cubic) { hits.push(`${m.wingsApart} wings: ${path.join(' ')}`); break; }
        nonCubicSplit++;
      }
    }
  }
  console.log(`non-cubic split states seen ${nonCubicSplit}; cubic hits ${hits.length}\n${hits.join('\n')}`);
});
