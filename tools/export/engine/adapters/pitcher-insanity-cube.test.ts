import { describe, expect, it } from 'vitest';
import { InsanityState } from '../../../../src/insanity/state';
import { AXIS_ORDER } from '../../../../src/insanity/config';
import { INSANITY_PIECES } from '../../../../src/insanity/pieces';
import { adapter } from './pitcher-insanity-cube';

describe('pitcher-insanity-cube adapter (scratch)', () => {
  it('solved state has 42 stickers and stop counts', () => {
    const s = adapter.solved();
    expect(adapter.stickers(s).length).toBe(42);
    expect(INSANITY_PIECES.length).toBe(17);
    let max = 0;
    let st: InsanityState = s;
    let rng = 12345;
    const rand = () => ((rng = (rng * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    let legal = 0;
    for (let step = 0; step < 150; step++) {
      for (const ax of AXIS_ORDER) for (const d of [1, -1] as const) max = Math.max(max, st.stops(ax, d).length);
      const ok = adapter.tokens.filter((t) => adapter.apply(st, t) !== null);
      legal += ok.length;
      const t = ok[Math.floor(rand() * ok.length)];
      st = adapter.apply(st, t)!;
    }
    console.log('max stops', max, 'avg legal tokens', legal / 150);
  }, 600000);
});
