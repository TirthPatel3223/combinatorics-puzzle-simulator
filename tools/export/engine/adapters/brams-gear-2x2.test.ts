import { describe, expect, it } from 'vitest';
import { adapters } from './brams-gear-2x2';

describe('brams-gear-2x2 adapters', () => {
  for (const a of adapters) {
    it(`${a.id}: counts, inverses, U order, rigid y`, () => {
      const home = a.solved();
      const st = a.stickers(home);
      expect(st.length).toBe(a.id.endsWith('plus') ? 40 : 32);
      expect(new Set(st.map((s) => s.key)).size).toBe(st.length);
      const fmt = (s: ReturnType<typeof a.stickers>) => s.map((x) => [...x.centre, ...x.normal].map((v) => v.toFixed(4)).join(',')).join('|');
      for (const t of a.tokens) expect(fmt(a.stickers(a.apply(a.apply(home, t)!, a.inverse[t])!))).toBe(fmt(st));
      let s = home;
      let order = 0;
      for (let i = 1; i <= 120; i++) { s = a.apply(s, 'U')!; if (fmt(a.stickers(s)) === fmt(st)) { order = i; break; } }
      expect(order).toBe(a.id.endsWith('plus') ? 24 : 56);
      // U D' is a rigid rotation about y by 90 degrees of every sticker
      const r = a.stickers(a.apply(a.apply(home, 'U')!, "D'")!);
      r.forEach((x, i) => {
        const h = st[i]!;
        const rot = (v: readonly number[]) => [v[2] === 0 ? 0 : -v[2], v[1], v[0]]; // (x,y,z)->(-z,y,x) or inverse
        const cand = [rot(h.centre), [h.centre[2], h.centre[1], -h.centre[0]]];
        const ok = cand.some((c) => c.every((v, j) => Math.abs(v - x.centre[j]!) < 1e-6));
        expect(ok).toBe(true);
      });
    });
  }
});
