/** Counts pieces, tries the example and a few scrambles: ONLY=id,id -> fit-out/assorted/quick-<id>.txt */
import { writeFileSync } from 'node:fs';
import { env } from 'node:process';
import { it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { scramble, seededRng } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
it('quick', () => {
  for (const id of env.ONLY!.split(',') as AssortedId[]) {
    const t = performance.now();
    const m = new Model(specOf(id));
    const s = State.solved(m);
    const out = [`${id}: ${m.count} pieces, core ${!!m.core}, faces a piece ${[...new Set(m.pieces.map((p) => p.faces.length))].join('/')}, free ${s.free().map((g) => m.spec.grips[g].name).join(' ')}, ${Math.round(performance.now() - t)} ms`];
    try {
      for (const x of parseSequence(m, m.spec.example)) { const turn = resolveMove(s, x); if (!turn || !s.apply(turn)) throw new Error(`example blocked at ${m.spec.grips[x.grip].name}`); }
      const u = performance.now();
      const sc = scramble(m, seededRng(1));
      out.push(`  ${sc.turns.length} turns in ${Math.round(performance.now() - u)} ms: ${sc.turns.map((x) => x.name).join(' ')}`);
    } catch (e) { out.push(`  ${(e as Error).message}`); }
    writeFileSync(`fit-out/assorted/quick-${id}.txt`, `${out.join('\n')}\n`);
  }
});
