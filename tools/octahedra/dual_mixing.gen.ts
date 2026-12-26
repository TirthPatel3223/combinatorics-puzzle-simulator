/**
 * How long a scramble of the Dual Octahedron has to be, by what can be seen.
 *
 *   npx vitest run -c tools/octahedra/vitest.config.ts dual_mixing
 */
import { it } from 'vitest';
import { octaModel } from '../../src/octahedra/pieces';
import { generateScramble } from '../../src/octahedra/scramble';
import { seen } from '../../tests/octahedra/dualSeen';

it('mixing of the Dual Octahedron by length', () => {
  const model = octaModel('diansheng-dual-octahedron');
  const rows: string[] = [];
  for (const turns of [5, 10, 15, 20, 25, 30, 40, 60, 200]) {
    const sum = new Map<string, number>();
    const runs = 400;
    for (let i = 0; i < runs; i++) {
      const s = generateScramble(model, 5000 + i, { turns, combos: 0, jumble: 0 }).state;
      for (const [k, v] of Object.entries(seen(s))) sum.set(k, (sum.get(k) ?? 0) + v / runs);
    }
    rows.push(`${String(turns).padStart(3)} turns  ${[...sum].map(([k, v]) => `${k} ${v.toFixed(3)}`).join('  ')}`);
  }
  console.log(rows.join('\n'));
});
