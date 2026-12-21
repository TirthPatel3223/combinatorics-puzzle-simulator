import { describe, expect, it } from 'vitest';
import { adapter as a } from './galaxy-hexastar-prism';

describe('galaxy-hexastar-prism adapter', () => {
  it('counts and inverses', () => {
    const home = a.solved();
    const st = a.stickers(home);
    expect(st.length).toBe(236);
    expect(new Set(st.map((s) => s.key)).size).toBe(st.length);
    const fmt = (s: ReturnType<typeof a.stickers>) => s.map((x) => [...x.centre, ...x.normal].map((v) => v.toFixed(4)).join(',')).join('|');
    let legal = 0;
    for (const t of a.tokens) {
      const n = a.apply(home, t);
      if (!n) continue;
      legal++;
      const back = a.apply(n, a.inverse[t]);
      expect(back).not.toBeNull();
      expect(fmt(a.stickers(back!))).toBe(fmt(st));
    }
    expect(legal).toBeGreaterThan(0);
  });
});
