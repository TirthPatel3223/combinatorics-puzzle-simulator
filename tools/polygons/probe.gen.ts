/** Pieces, free layers, reachable positions of the slice, build faults and times: npx vitest run --config tools/polygons/vitest.config.ts probe */
import Module from 'manifold-3d';
import { it } from 'vitest';
import { POLYGONS } from '../../src/assorted/families/polygons';
import type { AssortedId } from '../../src/assorted/ids';
import { Model } from '../../src/assorted/model';
import { buildPieces } from '../../src/assorted/render/csg';
import { scramble, seededRng } from '../../src/assorted/scramble';
import { specOf } from '../../src/assorted/specs';
import { State } from '../../src/assorted/state';

it('probe', async () => {
  const wasm = await Module();
  wasm.setup();
  for (const id of (process.env.ONLY?.split(',') ?? Object.keys(POLYGONS)) as AssortedId[]) {
    const model = new Model(specOf(id));
    const st = State.solved(model);
    const [u, s] = ['U', 'S'].map((n) => model.gripNamed(n));
    const n = 360 / model.spec.grips[u].degrees;
    const ok: number[] = [];
    for (let k = 0; k < n; k++) {
      if (st.canTurn(s)) ok.push(k);
      st.apply(st.step(u, 1), false);
    }
    const flipped = State.solved(model);
    flipped.apply(flipped.step(s, 1), false);
    const t = performance.now();
    const built = buildPieces(wasm, model, model.pieces);
    console.log(id, 'pieces', model.count, 'free', State.solved(model).free().length + '/' + model.spec.grips.length, 'members', model.spec.grips.map((_, g) => State.solved(model).members(g).length).join(), `slice free after U x ${ok.join()} of ${n}`, 'shape kept by S', flipped.inShape(), 'faults', built.reduce((a, b) => a + b.faults, 0), 'tris', built.reduce((a, b) => a + b.indices.length / 3, 0), 'bare', built.reduce((a, b) => a + b.paint.filter((x) => x < 0).length, 0), `${Math.round(performance.now() - t)} ms`, scramble(model, seededRng(1)).turns.map((x) => x.name).join(' '));
  }
}, 600000);
