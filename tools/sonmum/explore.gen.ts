import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

it('random walks: do inner slices ever free up?', () => {
  const spec = getMixupSpec('son-mum-v2');
  const rng = mulberry32(7);
  const seen = new Map<string, number>();
  let walks = 0;
  for (let w = 0; w < 300; w++) {
    const s = MixupState.solved(spec);
    for (let k = 0; k < 40; k++) {
      const legal = s.slices.filter((x) => s.checkTurn(x.id, 1).ok);
      for (const l of legal) seen.set(l.id, (seen.get(l.id) ?? 0) + 1);
      const pick = legal[Math.floor(rng() * legal.length)];
      const step = pick.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, -2, 3, -3, 4][Math.floor(rng() * 7)];
      s.tryTurn(pick.id, step);
    }
    walks++;
  }
  console.log('legal-slice histogram', [...seen.entries()].sort().map(([k, v]) => `${k}:${v}`).join(' '));
});
