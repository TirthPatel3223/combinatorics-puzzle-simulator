/** npx vite-node tools/dodeca/bigmix.gen.ts [turns per layer]: how well scrambles of the many-layered minxes mix. */
import { BIGMINX_IDS } from '../../src/bigminx/ids';
import { bigminxModel } from '../../src/bigminx/model';
import { PER_LAYER, scrambleMoves } from '../../src/bigminx/scramble';
import { BigminxState } from '../../src/bigminx/state';
import { FACE_COUNT } from '../../src/petaminx/geometry';
import { mulberry32 } from '../../src/puzzle/moves';
import { length, sub } from '../../src/puzzle/vec';

const per = Number(process.argv[2] ?? PER_LAYER);
for (const id of BIGMINX_IDS.slice(1)) {
  const model = bigminxModel(id);
  const { pieces } = model;
  const k = model.spec.cuts.length;
  // Each piece with the nearest few others.
  const pairs = pieces.flatMap((p, i) => pieces.map((q, j) => ({ j, d: length(sub(p.rep, q.rep)) })).filter((x) => x.j !== i).sort((a, b) => a.d - b.d).slice(0, 4).map((x) => [i, x.j]));
  for (const seed of [1, 2]) {
    const s = BigminxState.solved(model);
    const moves = scrambleMoves(k, mulberry32(seed), k * FACE_COUNT * per);
    const t = performance.now();
    moves.forEach((m) => s.apply(m));
    const ms = performance.now() - t;
    const kept = pairs.filter(([a, b]) => s.pose(a) === s.pose(b)).length;
    const home = pieces.filter((_, i) => s.pose(i) === 0).length;
    console.log(`${id}: ${moves.length} turns in ${ms.toFixed(0)} ms, tiles off their face ${((100 * s.wrongStickers()) / model.stickers).toFixed(1)}%, neighbours still together ${((100 * kept) / pairs.length).toFixed(1)}%, pieces never moved or back ${((100 * home) / pieces.length).toFixed(1)}%`);
  }
}
