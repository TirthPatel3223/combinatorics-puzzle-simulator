import { it } from 'vitest';
import { adapter, MAX_STOP_INDEX } from './lanlan-sunflower-cube';
import { AXIS_COUNT } from '../../../../src/sunflower/geometry';
import type { SunflowerState } from '../../../../src/sunflower/state';

it('stop counts, sticker counts, inverses', () => {
  const st0 = adapter.stickers(adapter.solved());
  console.log('stickers', st0.length, 'visible', st0.filter((s) => s.colour < 6).length);
  let state = adapter.solved() as SunflowerState;
  let maxStops = 0;
  let bad = 0;
  let moved = 0;
  for (let step = 0; step < 1500; step++) {
    for (let ax = 0; ax < AXIS_COUNT; ax++) {
      if (!state.canTurn(ax)) continue;
      for (const dir of [1, -1] as const) {
        const j = state.stops(ax, dir).filter((s) => s.angle < Math.PI - 1e-4).length;
        maxStops = Math.max(maxStops, j);
      }
    }
    const tok = adapter.tokens[Math.floor(Math.random() * adapter.tokens.length)];
    const nx = adapter.apply(state, tok);
    if (!nx) continue;
    moved++;
    const back = adapter.apply(nx, adapter.inverse[tok]);
    const a = adapter.stickers(state);
    if (!back || adapter.stickers(back).some((s, i) => Math.hypot(...s.centre.map((x, k) => x - a[i].centre[k])) > 1e-6)) bad++;
    state = nx as SunflowerState;
  }
  console.log('max stops <180 in one direction', maxStops, 'limit', MAX_STOP_INDEX, 'moved', moved, 'bad inverses', bad, 'free axes', state.freeAxes().size);
}, 600000);
