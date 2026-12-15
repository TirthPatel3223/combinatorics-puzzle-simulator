import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import { scrambleMixup } from '../../src/mixup/scramble';
import { offCubeCount, scrambleReport } from '../../src/mixup/sonmum4Scramble';
import { wedgesApart } from '../../src/mixup/sonmum4v2Scramble';

it('scramble quality over seeds', () => {
  const spec = getMixupSpec('4x4-son-mum-v2');
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = MixupState.solved(spec);
    const t0 = performance.now();
    const moves = scrambleMixup(s, undefined, seed);
    const ms = performance.now() - t0;
    const r = scrambleReport(s);
    console.log(`seed ${seed}: ${moves.length} moves ${ms.toFixed(0)} ms | wedges apart ${wedgesApart(s)}/24 | whole ${r.wholeBlocks} quarters ${r.fusedQuarters} wingPairs ${r.fusedWingPairs} neigh ${r.fusedNeighbours}/${r.totalNeighbours} atHome ${r.atHome}/152 | off-cube ${offCubeCount(s)}`);
  }
});
