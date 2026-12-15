/**
 * Which slices of the Son-Mum 4x4 V3 are ever legal?  Random walks over legal moves from solved; every state's
 * legal-slice set is added to a tally.  Run: npx vitest run --config tools/sonmum4v3/vitest.config.ts tools/sonmum4v3/explore.gen.ts
 */
import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

it('tallies legal slices', () => {
  const base = MixupState.solved(getMixupSpec('4x4-son-mum-v3'));
  console.log('slices', base.slices.map((s) => `${s.id}:${s.stepOrder}`).join(' '));
  console.log('solved legal', base.legalSlices().map((s) => s.id).join(' '));
  const tally = new Map<string, number>();
  const rng = mulberry32(7);
  let states = 0;
  const t0 = Date.now();
  for (let walk = 0; walk < 40; walk++) {
    const s = base.clone();
    for (let k = 0; k < 400; k++) {
      const legal = s.legalSlices();
      states++;
      for (const sl of legal) tally.set(sl.id, (tally.get(sl.id) ?? 0) + 1);
      if (legal.length === 0) break;
      const sl = legal[Math.floor(rng() * legal.length)];
      const steps = sl.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, -2, 3, -3, 4][Math.floor(rng() * 7)];
      s.tryTurn(sl.id, steps);
    }
  }
  console.log('states', states, 'ms', Date.now() - t0);
  console.log([...tally.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`).join(' '));
  console.log('never legal:', base.slices.filter((s) => !tally.has(s.id)).map((s) => s.id).join(' '));
}, 600_000);
