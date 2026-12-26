import { it } from 'vitest';
import { adapter, P_ANGLES } from './dayan-shuangfeiyan';
import { AXIS_COUNT } from '../../../../src/shuangfeiyan/geometry';
import type { ShuangFeiYanState } from '../../../../src/shuangfeiyan/state';

it('stickers, stop angles, inverses', () => {
  const st0 = adapter.stickers(adapter.solved());
  console.log('stickers', st0.length, 'visible', st0.filter((s) => s.colour < 6).length);
  const cross = (a: number[], b: number[]) => Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]);
  // pieces with one sticker: centre must not be parallel to the normal
  const byPiece = new Map<string, number[]>();
  st0.forEach((s) => { const p = s.key.split(':')[0]; byPiece.set(p, [...(byPiece.get(p) ?? []), cross(s.centre as number[], s.normal as number[])]); });
  const single = [...byPiece.values()].filter((v) => v.length === 1).map((v) => v[0]);
  console.log('single-sticker pieces', single.length, 'min |c x n|', Math.min(...single));
  let state = adapter.solved() as ShuangFeiYanState;
  let unknown = new Set<string>();
  let bad = 0, moved = 0, dropped = 0;
  const known = [...P_ANGLES, Math.PI / 3, 2 * Math.PI / 3, Math.PI];
  for (let step = 0; step < 600; step++) {
    for (let ax = 0; ax < AXIS_COUNT; ax++) {
      if (!state.canTurn(ax)) continue;
      for (const dir of [1, -1] as const) {
        for (const s of state.stops(ax, dir)) {
          const a = s.angle > Math.PI + 1e-4 ? 2 * Math.PI - s.angle : s.angle;
          if (!known.some((k) => Math.abs(k - a) < 2e-5)) unknown.add((a * 180 / Math.PI).toFixed(4));
        }
      }
    }
    const tok = adapter.tokens[Math.floor(Math.random() * adapter.tokens.length)];
    const nx = adapter.apply(state, tok);
    if (!nx) { dropped++; continue; }
    moved++;
    const back = adapter.apply(nx, adapter.inverse[tok]);
    const a = adapter.stickers(state);
    if (!back || adapter.stickers(back).some((s, i) => Math.hypot(...s.centre.map((x, k) => x - a[i].centre[k])) > 1e-6)) bad++;
    state = nx as ShuangFeiYanState;
  }
  console.log('unknown stop angles', [...unknown], 'moved', moved, 'dropped/blocked', dropped, 'bad inverses', bad, 'free axes', state.freeAxes().size);
}, 600000);
