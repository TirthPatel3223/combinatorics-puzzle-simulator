import { it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { MixupState } from '../../src/mixup/state';

it('compare', () => {
  const legal = (s: MixupState) => s.slices.filter((x) => s.checkTurn(x.id, 1).ok).map((x) => x.id).sort().join(' ');
  for (const id of ['3x3-mixup', '3x3-mixup-plus', 'son-mum-v2']) {
    const s = MixupState.solved(getMixupSpec(id));
    const t = s.clone();
    t.turn('E', 1);
    const m = t.checkTurn('M', 1);
    console.log(id, 'solved:', legal(s), '| after E1:', legal(t), '| M blockers:', m.ok ? 'none' : m.blockers.map((i) => t.pieces[i].label).join(','));
  }
});
