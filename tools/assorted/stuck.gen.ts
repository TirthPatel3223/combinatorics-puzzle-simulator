/** Where a puzzle can go from solved: states within reach of plain turns, level by level. ONLY=id */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import { Model } from '../../src/assorted/model';
import { cycleOf } from '../../src/assorted/spec';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
it.each(env.ONLY!.split(',').map((x) => [x]))('%s', (id) => {
  const model = new Model(specOf(id as never)), { grips } = model.spec, end = Date.now() + 25000;
  const key = (s: State) => model.pieces.map((_, i) => s.orientation(i)).join();
  let level = [State.solved(model)]; const seen = new Set([key(level[0])]); const out: string[] = [];
  const apart = new Set<string>();
  for (let d = 0; d < 12 && level.length && Date.now() < end; d++) {
    const next: State[] = []; let free = 0; const kinds = new Set<string>();
    for (const s of level) {
      const f = s.free(); free += f.length;
      for (const g of f) { kinds.add(grips[g].name); const n = grips[g].degrees ? cycleOf(grips[g]) : 0; for (let k = 1; k < n; k++) { const t = s.clone(); t.apply(s.step(g, k), false); const q = key(t); if (!seen.has(q) && seen.size < 150000) { seen.add(q); next.push(t); } } }
      if (Date.now() > end) break;
    }
    for (const s of level) for (let i = 0; i < model.pieces.length; i++) for (let j = i + 1; j < model.pieces.length; j++) if (s.orientation(i) !== s.orientation(j)) apart.add(i + '-' + j);
    out.push(`${d}: ${level.length} states, free ${(free / level.length).toFixed(1)} [${[...kinds].join(' ')}]`);
    level = next;
  }
  const n = model.pieces.length, never: string[] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!apart.has(i + '-' + j)) never.push(i + '-' + j);
  writeFileSync(`fit-out/assorted/stuck-${id}.txt`, `${id} pieces ${n}, grips ${grips.map((g) => g.name + g.degrees).join(' ')}\n  ${out.join('\n  ')}\n  never apart: ${never.length > 30 ? never.length : never.join(' ')}`);
});
