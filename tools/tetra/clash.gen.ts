/**
 * How far two parts of a round-cut puzzle run into each other while a layer turns, in cubic millimetres.
 *   ONLY=gear npx vitest run -c tools/tetra/vitest.config.ts clash --disable-console-intercept
 */
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { tetraModel } from '../../src/tetra/pieces';
import { TETRA_IDS, TETRA_SPECS } from '../../src/tetra/specs';
import { TetraState } from '../../src/tetra/state';
import { clashes, closedSolids } from './solids';

it.each(TETRA_IDS.filter((x) => TETRA_SPECS[x].round && x.includes(process.env.ONLY ?? '')))('%s', async (id) => {
  const model = tetraModel(id);
  const solids = closedSolids(await loadManifoldKernel(), model);
  const s = TetraState.solved(model);
  for (let turn = 1; turn < 3; turn++) {
    for (const t of [0, 0.1, 0.23, 0.37, 0.5, 0.61, 0.8]) {
      console.log(id, 'turn', turn, 'at', t, [...clashes(model, solids, s, t)].filter(([, v]) => v > 0.05).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ') || 'clear');
    }
    s.apply(s.stepTurn(0, 1));
  }
});
