/** Pieces by how many faces they show, hidden ones, and what can turn when solved -> fit-out/cubemods/counts.txt */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { CUBEMODS } from '../../src/cubemods/ids';
import { Model } from '../../src/cubemods/model';
import { specOf } from '../../src/cubemods/specs';
import { State } from '../../src/cubemods/state';
it('counts', () => writeFileSync('fit-out/cubemods/counts.txt', CUBEMODS.map(({ id }) => {
  const m = new Model(specOf(id)), n: number[] = [];
  for (const p of m.pieces) if (!p.hidden) n[p.faces.length] = (n[p.faces.length] ?? 0) + 1;
  const st = State.solved(m), free = new Set(st.free());
  const stops = m.spec.jumbles ? [...new Set(m.spec.grips.map((_, i) => st.stops(i, 1).map((s) => (s.angle * 180 / Math.PI).toFixed(2)).join('/')))].join(' | ') : '';
  return `${id}: faces ${Array.from(n, (x) => x ?? 0).join(',')} hidden ${m.pieces.filter((p) => p.hidden).length} count ${m.count} group ${m.spec.group.length} grips ${[...new Set(m.spec.grips.map((g) => `${g.group}:${g.degrees}`))].join(', ')} blocked ${m.spec.grips.filter((_, i) => !free.has(i)).map((g) => g.name).join(',')} stops ${stops}`;
}).join('\n') + '\n'));
