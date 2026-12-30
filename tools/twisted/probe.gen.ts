/** npx vite-node tools/twisted/probe.gen.ts  Pieces, stickers and open layers of the six on src/gridmods. */
import type { GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { TWISTED } from '../../src/gridmods/twisted';

for (const id of Object.keys(TWISTED) as GridModId[]) {
  const t = performance.now();
  const m = new Model(specOf(id));
  const s = State.solved(m);
  const g = m.spec.grips;
  console.log(id, m.pieces.length, 'pieces', m.pieces.reduce((a, p) => a + p.faces.length, 0), 'faces', [...new Set(m.pieces.map((p) => p.faces.length))].join('/'), `${(performance.now() - t).toFixed(0)} ms`);
  console.log('  open:', g.filter((_, i) => s.canTurn(i)).map((x) => x.name).join(' '), '| shut:', g.filter((_, i) => !s.canTurn(i)).map((x) => x.name).join(' '));
}
