/**
 * Plays a scramble and looks after every turn whether two parts share room at rest; names the first turn that does it.
 *   ONLY=fot npx vitest run -c tools/tetra/vitest.config.ts scrambled --disable-console-intercept
 */
import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { tetraModel } from '../../src/tetra/pieces';
import { generateScramble } from '../../src/tetra/scramble';
import { TETRA_IDS, TETRA_SPECS } from '../../src/tetra/specs';
import { TetraState } from '../../src/tetra/state';
import { clashes, closedSolids } from './solids';

it.each(TETRA_IDS.filter((x) => TETRA_SPECS[x].round && x.includes(process.env.ONLY ?? '')))('%s', async (id) => {
  const model = tetraModel(id);
  const solids = closedSolids(await loadManifoldKernel(), model);
  const s = TetraState.solved(model);
  const { turns } = generateScramble(model, 7);
  for (const [i, t] of turns.entries()) {
    s.apply(t);
    const bad = [...clashes(model, solids, s, 0)].filter(([, v]) => v > 0.05);
    if (bad.length) {
      console.log(id, 'turn', i + 1, turns.slice(0, i + 1).map((x) => x.label).join(' '), bad.map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
      return;
    }
  }
  console.log(id, 'clear after each of', turns.length, 'turns');
}, 600_000);
