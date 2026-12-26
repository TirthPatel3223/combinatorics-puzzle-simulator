/** The lines each puzzle turns about, as tests/classification.test.ts counts them -> fit-out/assorted/lines.txt */
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { ASSORTED } from '../../src/assorted/ids';
import { specOf } from '../../src/assorted/specs';
import { dot } from '../../src/puzzle/vec';
it('x', () => writeFileSync('fit-out/assorted/lines.txt', ASSORTED.map(({ id }) => { const s = specOf(id), l: { n: readonly number[]; o: number }[] = []; for (const g of s.grips) { const o = 360 / (g.degrees || 360), f = l.find((x) => Math.abs(dot(x.n as never, g.axis)) > 0.9999); if (f) f.o = Math.max(f.o, o); else l.push({ n: g.axis, o }); } const c = new Map<number, number>(); l.forEach((x) => c.set(x.o, (c.get(x.o) ?? 0) + 1)); return `${id}: ${[...c].map(([o, n]) => `${n} lines of ${o}`).join(', ')} | ${s.kind} | ${[...new Set(s.grips.map((g) => `${g.group} ${g.degrees}`))].join(', ')}`; }).join('\n')));
