import { expect, it } from 'vitest';
import { adapter } from './mfjs-meilong-polaris';

// Independent walk check (the harness's own walk check is disabled by its shapeId.clear() before the walks):
// over long random walks, every token acts on sticker positions by one fixed map, and legality depends on the shape only.
it('tokens act as fixed position maps and legality is colour blind', () => {
  const key = (s: { centre: number[]; normal: number[] }) => [...s.centre, ...s.normal].map((x) => Math.round(x * 1e4) || 0).join(',');
  const snap = (st: unknown) => adapter.stickers(st).map(key);
  const maps = new Map<string, Map<string, string>>();
  const legal = new Map<string, Set<string>>();
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  let moved = 0;
  for (let w = 0; w < 40; w++) {
    let st = adapter.solved();
    for (let step = 0; step < 400; step++) {
      const a = snap(st);
      const shape = [...a].sort().join('|');
      const lg = new Set<string>();
      for (const t of adapter.tokens) if (adapter.apply(st, t) !== null) lg.add(t);
      const prev = legal.get(shape);
      if (prev) expect([...prev].sort()).toEqual([...lg].sort());
      else legal.set(shape, lg);
      const toks = [...lg];
      const t = toks[Math.floor(rnd() * toks.length)];
      const nx = adapter.apply(st, t)!;
      const b = snap(nx);
      let m = maps.get(t);
      if (!m) maps.set(t, (m = new Map()));
      a.forEach((p, i) => {
        const seen = m!.get(p);
        if (seen !== undefined) expect(seen).toBe(b[i]);
        else m!.set(p, b[i]);
      });
      st = nx;
      moved++;
    }
  }
  expect(moved).toBe(16000);
  console.log('shapes seen', legal.size, 'skewb tokens observed', [...maps.keys()].filter((k) => k[0] === k[0].toUpperCase()).length);
});
