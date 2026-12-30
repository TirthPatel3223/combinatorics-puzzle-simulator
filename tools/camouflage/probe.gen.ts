/** Counts, free parts, and how often each part is free on long walks. ONLY=ids npx vitest run --config tools/bandaged/vitest.config.ts tools/camouflage/probe.gen.ts */
import { appendFileSync, mkdirSync, rmSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { HIDDEN } from '../../src/bandaged/hiddenIds';
import { Model } from '../../src/bandaged/model';
import { mulberry32 } from '../../src/bandaged/scramble';
import { specOf } from '../../src/bandaged/specs';
import { State } from '../../src/bandaged/state';
mkdirSync('fit-out/camouflage', { recursive: true });
const file = 'fit-out/camouflage/probe.txt';
rmSync(file, { force: true });
it.each(HIDDEN.filter((p) => !env.ONLY || env.ONLY.split(',').includes(p.id)).map((p) => [p.id] as const))('%s', (id) => {
  const model = new Model(specOf(id));
  const names = (s: State) => [...s.free()].map((g) => model.spec.grips[g].name).join(' ');
  const rng = mulberry32(5);
  const seen = model.spec.grips.map(() => 0);
  const kinds: Record<string, number> = {};
  model.pieces.forEach((p) => { kinds[p.kind] = (kinds[p.kind] ?? 0) + 1; });
  let [n, stuck] = [0, 0];
  const until = performance.now() + 6000;
  while (performance.now() < until && n < 4000) {
    const s = State.solved(model);
    let last = -1;
    for (let i = 0; i < 200; i++, n++) {
      s.free().forEach((g) => seen[g]++);
      let f = [...s.free()].filter((g) => g !== last);
      if (!f.length) { stuck++; f = [...s.free()]; }
      last = f[Math.floor(rng() * f.length)];
      const st = s.stops(last);
      s.apply({ grip: last, steps: st[Math.floor(rng() * st.length)] });
    }
  }
  appendFileSync(file, `${id}: ${model.pieces.length} pieces, ${model.visible} seen, ${model.stickerCount} stickers ${JSON.stringify(kinds)}\n  free: ${names(State.solved(model))}\n  walk ${n} turns, stuck ${stuck}: ${model.spec.grips.map((g, i) => `${g.name} ${Math.round((100 * seen[i]) / n)}%`).join(' ')}\n`);
}, 60000);
