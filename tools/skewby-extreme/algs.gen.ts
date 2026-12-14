/** npx vitest run -c tools/skewby-extreme/vitest.config.ts algs --reporter=verbose --silent=false */
import { it } from 'vitest';
import { parseTurns, resolveAlgorithm } from '../../src/skewbyextreme/notation';
import { buildModel } from '../../src/skewbyextreme/pieces';
import { ALGORITHMS, SHAPE_MANEUVERS, TRIANGLE_SPLIT } from '../../src/skewbyextreme/scramble';
import { ExtremeState } from '../../src/skewbyextreme/state';

it('tests inherited algorithms', () => {
  const model = buildModel();
  const all = [...ALGORITHMS, ...SHAPE_MANEUVERS, { name: 'triangle split', moves: TRIANGLE_SPLIT }];
  for (const a of all) {
    const st = ExtremeState.solved(model);
    const p = parseTurns(a.moves);
    if (!p.ok) { console.log(a.name, 'PARSE', p.error); continue; }
    const r = resolveAlgorithm(st, p.turns);
    if (!r.ok) { console.log(a.name, 'BLOCKED:', r.error); continue; }
    for (const t of r.turns) st.apply(t);
    const kinds: Record<string, number> = {};
    model.pieces.forEach((pc, i) => { if (st.orient[i] !== 0) kinds[pc.kind] = (kinds[pc.kind] ?? 0) + 1; });
    console.log(a.name.padEnd(22), 'cube', st.isCubeShape(), 'displaced', st.displaced().length, 'changed', JSON.stringify(kinds));
  }
});
