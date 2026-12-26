import { it } from 'vitest';
import { adapter, MAX_STOP_INDEX } from './lanlan-flower-copter';
import { AXIS_COUNT } from '../../../../src/flowercopter/geometry';
import { ALIGN_TOL } from '../../../../src/flowercopter/config';

it('stop counts, sticker counts, inverses', () => {
  const st0 = adapter.stickers(adapter.solved());
  console.log('stickers', st0.length);
  let state = adapter.solved();
  let maxStops = 0;
  let bad = 0;
  let free = 0;
  for (let step = 0; step < 1500; step++) {
    for (let a = 0; a < AXIS_COUNT; a++) {
      if (!state.canTurn(a)) continue;
      for (const dir of [1, -1] as const) {
        const j = state.stops(a, dir).filter((s) => s.angle < Math.PI - 1e-3).length;
        maxStops = Math.max(maxStops, j);
      }
    }
    const tok = adapter.tokens[Math.floor(Math.random() * adapter.tokens.length)];
    const nx = adapter.apply(state, tok);
    if (!nx) continue;
    const back = adapter.apply(nx, adapter.inverse[tok]);
    const s0 = adapter.stickers(state);
    if (!back || adapter.stickers(back).some((s, i) => Math.hypot(...s.centre.map((x, k) => x - s0[i].centre[k])) > 1e-6)) bad++;
    state = nx;
    free = state.freeAxes().size;
  }
  console.log('max stops <180 in one direction', maxStops, 'limit', MAX_STOP_INDEX, 'bad inverses', bad, 'free axes', free, ALIGN_TOL);
});
