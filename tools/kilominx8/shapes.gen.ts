/** Build time, size and parts of every shape: npx vitest run -c tools/kilominx8/vitest.config.ts shapes */
import { it } from 'vitest';
import { MM } from '../../src/kilominx8/config';
import { PIECE_KINDS } from '../../src/kilominx8/pieces';
import { PROTOTYPES, buildPieceSolid, buildShape } from '../../src/kilominx8/render/csg';
import { loadManifoldKernel } from '../../src/render/manifold';

it('measures the shapes', async () => {
  const wasm = await loadManifoldKernel();
  let total = 0;
  for (const kind of PIECE_KINDS) {
    const t = performance.now();
    let line = '';
    try {
      const s = buildShape(wasm, kind);
      line = `${s.body.indices.length / 3} triangles, stickers ${s.stickers.map((x) => x.outline.length)}`;
    } catch (e) {
      line = String(e);
    }
    const ms = performance.now() - t;
    total += ms;
    const m = buildPieceSolid(wasm, PROTOTYPES[kind]);
    const parts = m.decompose().map((p) => (p.volume() / MM ** 3).toFixed(1));
    console.log(kind.padEnd(6), `${ms.toFixed(0)} ms, ${line}, mm³ ${parts}`);
  }
  console.log('total', total.toFixed(0), 'ms');
});
