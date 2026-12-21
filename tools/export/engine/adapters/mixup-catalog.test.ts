import { it } from 'vitest';
import { MIXUP_CATALOG } from '../../../../src/mixup/catalog';
import { adapters } from './mixup-catalog';

const f = (s: { centre: number[]; normal: number[]; tangent?: number[] }) =>
  [...s.centre, ...s.normal, ...(s.tangent ?? [0, 0, 0])].map((x) => String(Math.round(x * 1e4) || 0)).join(',');

it('sticker counts match the catalog', () => {
  for (const a of adapters) {
    const spec = MIXUP_CATALOG.find((s) => s.id === a.id)!;
    const st = a.stickers(a.solved());
    if (st.length !== spec.expectedStickers) throw new Error(`${a.id}: ${st.length} stickers, expected ${spec.expectedStickers}`);
  }
});

it('every token is a fixed map of positions, undone by its inverse, over long random walks', () => {
  for (const a of adapters) {
    const maps = new Map<string, Map<string, string>>();
    const pres = new Map<string, Map<string, string>>();
    let state = a.solved();
    let bad = 0;
    let moved = 0;
    for (let step = 0; step < 4000 && bad < 5; step++) {
      const tok = a.tokens[Math.floor(Math.random() * a.tokens.length)];
      const nx = a.apply(state, tok);
      if (!nx) continue;
      const back = a.apply(nx, a.inverse[tok]);
      const x0 = a.stickers(state).map(f).join('|');
      if (!back || a.stickers(back).map(f).join('|') !== x0) { bad++; console.log('BAD INVERSE', a.id, tok); }
      const s0 = a.stickers(state), s1 = a.stickers(nx);
      const mp = maps.get(tok) ?? new Map<string, string>();
      maps.set(tok, mp);
      const pp = pres.get(tok) ?? new Map<string, string>();
      pres.set(tok, pp);
      for (let i = 0; i < s0.length; i++) {
        const x = f(s0[i]), y = f(s1[i]);
        const o = mp.get(x);
        if (o !== undefined && o !== y) { bad++; console.log('CONFLICT', a.id, tok, s0[i].key); break; }
        const o2 = pp.get(y);
        if (o2 !== undefined && o2 !== x) { bad++; console.log('PRECONFLICT', a.id, tok, s0[i].key); break; }
        mp.set(x, y);
        pp.set(y, x);
      }
      state = nx;
      moved++;
    }
    console.log('WALK', a.id, 'moves played', moved, 'bad', bad);
    if (bad) throw new Error(`${a.id}: inconsistent`);
  }
}, 600000);
