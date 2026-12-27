/** Pieces, free layers and how far plain turns go: npx vitest run --config tools/crazytetra/vitest.config.ts tools/crazytetra/pieces.gen.ts */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { ASSORTED } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { kindsOf } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';
import { length } from '../../src/puzzle/vec';
import { CRAZY_TETRAS } from '../../src/assorted/families/crazytetra';
mkdirSync('fit-out/crazytetra', { recursive: true });
it('pieces', () => {
  const out: string[] = [];
  for (const { id } of ASSORTED.filter((p) => p.id in CRAZY_TETRAS)) {
    const m = new Model(specOf(id));
    const st = State.solved(m), k = kindsOf(m), tally = new Map<string, number>();
    m.pieces.forEach((p, i) => { const n = `k${k[i]}: ${p.faces.length} faces, ${p.spots.length} spots, r ${length(p.center).toFixed(2)}${p.hidden ? ' hidden' : ''}`; tally.set(n, (tally.get(n) ?? 0) + 1); });
    out.push(`${id}: ${m.pieces.length} pieces, radius ${m.radius.toFixed(3)}, group ${m.spec.group.length}, core ${!!m.core}; ${m.spec.grips.map((g, i) => `${g.name} ${st.canTurn(i) ? 'free' : 'LOCKED'} ${st.members(i).length}`).join(', ')}`, ...[...tally].map(([n, c]) => `   ${c} x ${n}`));
  }
  writeFileSync('fit-out/crazytetra/pieces.txt', out.join('\n'));
}, 120000);
