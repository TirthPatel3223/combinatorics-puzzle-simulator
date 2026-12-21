import { it } from 'vitest';
import { adapter, MAX_STOP_INDEX } from './dayan-biyiniao';
import { AXIS_COUNT } from '../../../../src/biyiniao/geometry';
import type { BiYiNiaoState } from '../../../../src/biyiniao/state';

it('stop counts, sticker counts, inverses', () => {
  const st0 = adapter.stickers(adapter.solved());
  console.log('stickers', st0.length);
  let state = adapter.solved() as BiYiNiaoState;
  let maxStops = 0, bad = 0, moved = 0, pieceAmbig = 0;
  const seen = new Map<string, string>();
  for (let step = 0; step < 3000; step++) {
    for (let ax = 0; ax < AXIS_COUNT; ax++) {
      if (!state.canTurn(ax)) continue;
      for (const dir of [1, -1] as const) {
        maxStops = Math.max(maxStops, state.stops(ax, dir).filter((s) => s.angle < Math.PI - 1e-4).length);
      }
    }
    const tok = adapter.tokens[Math.floor(Math.random() * adapter.tokens.length)];
    const nx = adapter.apply(state, tok);
    if (!nx) continue;
    moved++;
    const back = adapter.apply(nx, adapter.inverse[tok]);
    const a = adapter.stickers(state);
    if (!back || adapter.stickers(back).some((s, i) => Math.hypot(...s.centre.map((x, k) => x - a[i].centre[k])) > 1e-6)) bad++;
    state = nx as BiYiNiaoState;
    const fk = adapter.stickers(state).map((s) => [...s.centre, ...s.normal].map((x) => Math.round(x * 1e4)).join(',')).join('|');
    let mk = '';
    for (let p = 0; p < 34; p++) mk += state.matrix(p).map((x) => Math.round(x * 1e4)).join(',') + ';';
    const prev = seen.get(fk);
    if (prev !== undefined && prev !== mk) pieceAmbig++;
    seen.set(fk, mk);
  }
  console.log('max stops <180', maxStops, 'limit', MAX_STOP_INDEX, 'moved', moved, 'bad inverses', bad, 'same frames different matrices', pieceAmbig, 'free axes', state.freeAxes().size);
}, 600000);
