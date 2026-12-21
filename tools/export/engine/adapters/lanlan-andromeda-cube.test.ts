import { it } from 'vitest';
import { adapter, MAX_NUM, MAX_STAR } from './lanlan-andromeda-cube';
import { AXIS_COUNT } from '../../../../src/andromeda/geometry';
import type { AndromedaState } from '../../../../src/andromeda/state';

it('stop counts, sticker counts, inverses', () => {
  const st0 = adapter.stickers(adapter.solved());
  console.log('stickers', st0.length);
  let state = adapter.solved();
  let maxNum = 0, maxStar = 0, bad = 0, moved = 0;
  const startFree = (state as AndromedaState).freeAxes().length;
  for (let step = 0; step < 3000; step++) {
    for (let ax = 0; ax < AXIS_COUNT; ax++) {
      if (!state.canTurn(ax)) continue;
      for (const dir of [1, -1] as const) {
        const s = state.stops(ax, dir).filter((x) => Math.abs(x.angle) < Math.PI - 1e-6);
        maxNum = Math.max(maxNum, s.filter((x) => x.unlocks.length >= 2).length);
        maxStar = Math.max(maxStar, s.filter((x) => x.unlocks.length < 2).length);
      }
    }
    const legal = adapter.tokens.filter((t) => adapter.apply(state, t));
    if (!legal.length) break;
    const tok = legal[Math.floor(Math.random() * legal.length)];
    const nx = adapter.apply(state, tok)!;
    moved++;
    const back = adapter.apply(nx, adapter.inverse[tok]);
    const a = adapter.stickers(state);
    if (!back || adapter.stickers(back).some((s, i) => Math.hypot(...s.centre.map((x, k) => x - a[i].centre[k])) > 1e-6)) bad++;
    state = nx;
  }
  console.log('startFree', startFree, 'max numbered', maxNum, 'limit', MAX_NUM, 'max star', maxStar, 'limit', MAX_STAR, 'moved', moved, 'bad inverses', bad, 'free axes', state.freeAxes().length);
}, 600000);
