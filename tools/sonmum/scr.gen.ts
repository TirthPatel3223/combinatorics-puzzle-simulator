import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { scrambleSonMum, sonMumMixing } from '../../src/mixup/sonmumScramble';
import { MixupState } from '../../src/mixup/state';

it('scramble quality vs tolerance', () => {
  for (const tol of [0.05, 0.06, 0.065, 0.08]) {
    const spec = { ...getMixupSpec('son-mum-v2'), straddleTol: tol };
    const rows: string[] = [];
    for (const seed of [1, 2, 3]) {
      const s = MixupState.solved(spec);
      const t0 = Date.now();
      const moves = scrambleSonMum(s, 24, seed * 7919, 200);
      const m = sonMumMixing(s);
      rows.push(`seed${seed}: ${moves.length} moves, wings ${m.wingsApart}/24, sons ${m.sonsSplit}/6, cells ${m.sonCellsApart}/54, cubic ${m.cubic}, ${Date.now() - t0}ms`);
    }
    console.log(`tol ${tol}\n  ` + rows.join('\n  '));
  }
});
