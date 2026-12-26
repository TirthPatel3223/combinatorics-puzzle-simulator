import { describe, expect, it } from 'vitest';
import { adapter as a } from './time-machine';

describe('time-machine adapter', () => {
  it('counts, inverses, rigidity', () => {
    const home = a.solved();
    const st = a.stickers(home);
    expect(st.length).toBe(8 * 6 + 72 * 2);
    expect(new Set(st.map((s) => s.key)).size).toBe(st.length);
    const fmt = (s: ReturnType<typeof a.stickers>) => s.map((x) => [...x.centre, ...x.normal].map((v) => v.toFixed(4)).join(',')).join('|');
    for (const t of a.tokens) expect(fmt(a.stickers(a.apply(a.apply(home, t)!, a.inverse[t])!))).toBe(fmt(st));
    // normals are unit and sticker centres are outside the unit cube
    for (const s of st) {
      expect(Math.hypot(...s.normal)).toBeCloseTo(1, 6);
      expect(Math.max(...s.centre.map(Math.abs))).toBeGreaterThan(1 - 1e-6);
    }
    // U has order 4, *U has order 12
    let s = home; let o = 0;
    for (let i = 1; i <= 12; i++) { s = a.apply(s, 'U')!; if (fmt(a.stickers(s)) === fmt(st)) { o = i; break; } }
    expect(o).toBe(4);
    s = home; o = 0;
    for (let i = 1; i <= 24; i++) { s = a.apply(s, '*U')!; if (fmt(a.stickers(s)) === fmt(st)) { o = i; break; } }
    expect(o).toBe(12);
  });
});
