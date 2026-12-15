import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import { scrambleMixup } from '../../src/mixup/scramble';
import { sonMumMixing, sonMumOrbitMix } from '../../src/mixup/sonmumScramble';

/** What the Scramble button gives for the Son-Mum V2. */
it('scramble quality', () => {
  const spec = getMixupSpec('son-mum-v2');
  for (let seed = 1; seed <= 6; seed++) {
    const s = MixupState.solved(spec);
    const t0 = performance.now();
    const moves = scrambleMixup(s, undefined, seed * 7919);
    const m = sonMumMixing(s);
    console.log(`seed ${seed}: ${moves.length} moves, ${(performance.now() - t0).toFixed(0)} ms, wingsApart ${m.wingsApart}, sonsSplit ${m.sonsSplit}, sonCellsApart ${m.sonCellsApart}, cubic ${m.cubic}, orbit ${JSON.stringify(sonMumOrbitMix(s))}`);
  }
});
