import { it } from 'vitest';
import { loadManifoldKernel } from '../../src/render/manifold';
import { PIECES, PIECE_KINDS, cells, reachesSurface } from '../../src/voidmasterpent/pieces';
import { pieceSolids } from '../../src/voidmasterpent/render/solids';
import { buildVisuals } from '../../src/voidmasterpent/render/meshes';

it('probe', async () => {
  const all = cells();
  const inner = all.filter((c) => !reachesSurface(c));
  console.log('cells', all.length, 'inner', inner.length, 'inner max radius', Math.max(...inner.flatMap((c) => c.vertices.map((v) => Math.hypot(...v)))));
  console.log(PIECE_KINDS.map((k) => `${k} ${PIECES.filter((p) => p.kind === k).length}`));
  const wasm = await loadManifoldKernel();
  let t = performance.now();
  const solids = pieceSolids(wasm, PIECE_KINDS.map((k) => PIECES.find((p) => p.kind === k)!));
  console.log('solids ms', performance.now() - t);
  for (const [i, s] of solids.entries()) console.log(PIECE_KINDS[i], s.body.volume(), s.body.decompose().length, s.body.numTri(), s.cap?.volume(), s.cap?.decompose().length);
  t = performance.now();
  const v = buildVisuals(wasm);
  console.log('visuals ms', performance.now() - t, v.visuals.length);
}, 60000);
