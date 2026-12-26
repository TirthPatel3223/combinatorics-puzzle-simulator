import { it } from 'vitest';
import { adapter, MAX_STOP_INDEX } from './lanlan-butterflower-cube';
import { AXIS_COUNT } from '../../../../src/butterflower/geometry';
import type { ButterflowerState } from '../../../../src/butterflower/state';

it('stop counts, sticker counts, inverses', () => {
  const st0 = adapter.stickers(adapter.solved());
  console.log('stickers', st0.length, 'visible', st0.filter((s) => s.colour < 6).length);
  let state = adapter.solved() as ButterflowerState;
  let maxStops = 0;
  let bad = 0;
  let moved = 0;
  let longOnly = 0;
  for (let step = 0; step < 1500; step++) {
    for (let ax = 0; ax < AXIS_COUNT; ax++) {
      if (!state.canTurn(ax)) continue;
      const a = state.stops(ax, 1).filter((s) => !s.isFull);
      const b = state.stops(ax, -1).filter((s) => !s.isFull);
      for (const arr of [a, b]) maxStops = Math.max(maxStops, arr.filter((s) => s.angle < Math.PI - 1e-4).length);
      for (const s of a) if (s.angle > Math.PI + 1e-4 && !b.some((t) => Math.abs(t.angle - (2 * Math.PI - s.angle)) < 1e-3)) longOnly++;
      for (const s of b) if (s.angle > Math.PI + 1e-4 && !a.some((t) => Math.abs(t.angle - (2 * Math.PI - s.angle)) < 1e-3)) longOnly++;
    }
    const tok = adapter.tokens[Math.floor(Math.random() * adapter.tokens.length)];
    const nx = adapter.apply(state, tok);
    if (!nx) continue;
    moved++;
    const back = adapter.apply(nx, adapter.inverse[tok]);
    const a = adapter.stickers(state);
    if (!back || adapter.stickers(back).some((s, i) => Math.hypot(...s.centre.map((x, k) => x - a[i].centre[k])) > 1e-6)) bad++;
    state = nx as ButterflowerState;
  }
  console.log('max stops <180 in one direction', maxStops, 'limit', MAX_STOP_INDEX, 'moved', moved, 'bad inverses', bad, 'stops >180 with no mirror', longOnly, 'free axes', state.freeAxes().size);
}, 600000);
