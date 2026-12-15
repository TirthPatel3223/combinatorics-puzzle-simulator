/** Scramble numbers for docs/mf8-son-mum-4x4-v3.md. Run: npx vitest run --config tools/sonmum4v3/vitest.config.ts tools/sonmum4v3/scramble_check.gen.ts --reporter=verbose --disableConsoleIntercept */
import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { scrambleMixup } from '../../src/mixup/scramble';
import { faceMixing, fusedPairFraction, isCubic, movedCount } from '../../src/mixup/sonmumMetrics';
import { MixupState } from '../../src/mixup/state';

it('scramble metrics', () => {
  const spec = getMixupSpec('4x4-son-mum-v3');
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = MixupState.solved(spec);
    const t0 = performance.now();
    const moves = scrambleMixup(s, undefined, seed);
    const ms = performance.now() - t0;
    console.log(`seed ${seed}: ${moves.length} moves, ${ms.toFixed(0)} ms, fused ${(fusedPairFraction(s) * 100).toFixed(1)}%, moved ${movedCount(s)}/86, face mixing ${faceMixing(s).toFixed(2)}, cubic ${isCubic(s)}`);
  }
});
