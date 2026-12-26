import { it } from 'vitest';
import { adapter } from './square-1';
const f = (s: { centre: number[]; normal: number[] }) => [...s.centre, ...s.normal].map((x) => String(Math.round(x * 1e4) || 0)).join(',');
it('consistency of maps', () => {
  const maps = new Map<string, Map<string, string>>();
  const pres = new Map<string, Map<string, string>>();
  let state = adapter.solved();
  let bad = 0;
  for (let step = 0; step < 20000 && bad < 5; step++) {
    const tok = adapter.tokens[Math.floor(Math.random() * adapter.tokens.length)];
    const nx = adapter.apply(state, tok);
    if (!nx) continue;
    const a = adapter.stickers(state), b = adapter.stickers(nx);
    const mp = maps.get(tok) ?? new Map<string, string>();
    maps.set(tok, mp);
    const pp = pres.get(tok) ?? new Map<string, string>();
    pres.set(tok, pp);
    for (let i = 0; i < a.length; i++) {
      const x = f(a[i]), y = f(b[i]);
      const old = mp.get(x);
      if (old !== undefined && old !== y) {
        bad++;
        console.log('CONFLICT', tok, 'sticker', a[i].key, x, old, y);
        break;
      }
      const o2 = pp.get(y);
      if (o2 !== undefined && o2 !== x) { bad++; console.log('PRECONFLICT', tok, a[i].key, y, o2, x); break; }
      pp.set(y, x);
      mp.set(x, y);
    }
    state = nx;
  }
  console.log('bad', bad);
});
