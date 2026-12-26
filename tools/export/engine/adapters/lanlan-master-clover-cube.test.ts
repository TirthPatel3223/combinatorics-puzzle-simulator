import { it } from 'vitest';
import { adapter, MAX_JUMBLE_INDEX } from './lanlan-master-clover-cube';
import { MasterCloverState } from '../../../../src/masterclover/state';
import { CUT_COUNT } from '../../../../src/masterclover/geometry';

it('stop counts, sticker counts, inverses', () => {
  const st0 = adapter.stickers(adapter.solved());
  console.log('stickers', st0.length, 'visible', st0.filter((s) => s.colour < 6).length);
  let state = adapter.solved();
  let maxStops = 0;
  let shifted = 0;
  let bad = 0;
  for (let step = 0; step < 6000; step++) {
    for (let cut = 0; cut < CUT_COUNT; cut++) {
      if (!state.canTurn(cut)) continue;
      for (const dir of [1, -1] as const) {
        const j = state.stops(cut, dir).filter((s) => !s.isHalf && s.angle < Math.PI - 1e-4).length;
        const j2 = state.stops(cut, dir).filter((s) => !s.isHalf).length;
        maxStops = Math.max(maxStops, j);
        if (j2 !== 4) shifted++;
      }
    }
    const tok = adapter.tokens[Math.floor(Math.random() * adapter.tokens.length)];
    const nx = adapter.apply(state, tok);
    if (!nx) continue;
    const back = adapter.apply(nx, adapter.inverse[tok]);
    if (!back || adapter.stickers(back).some((s, i) => Math.hypot(...s.centre.map((x, k) => x - adapter.stickers(state)[i].centre[k])) > 1e-6)) bad++;
    state = nx;
  }
  console.log('max jumble stops <180 in one direction', maxStops, 'limit', MAX_JUMBLE_INDEX, 'states with stops != 4 (cut-dirs)', shifted, 'bad inverses', bad, 'free cuts', (state as MasterCloverState).freeCuts().length);
});
