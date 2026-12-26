/**
 * How well the scramble mixes, by length, over several seeds: share of each family's stickers off
 * their face, how far the shape is from a dodecahedron, faces still free, and the time to build one.
 *
 *   npx vitest run -c tools/sunminx/vitest.config.ts mixing --disableConsoleIntercept
 */
import { it } from 'vitest';
import { dot } from '../../src/puzzle/vec';
import { FACES } from '../../src/sunminx/geometry';
import { PIECES, SHAPES, shapeSamples } from '../../src/sunminx/pieces';
import { scramble } from '../../src/sunminx/scramble';
import { SunminxState } from '../../src/sunminx/state';

const SEEDS = 10;
const FAMILIES = ['kite', 'sliver-shallow', 'sliver-deep', 'edge', 'corner'];

it('measures mixing', () => {
  let t = performance.now();
  shapeSamples();
  scramble(999);
  console.log(`first scramble, cold: ${(performance.now() - t).toFixed(0)} ms`);
  console.log(`moves | off face of 372 | ${FAMILIES.join(' | ')} | stickers out of shape | faces free | ms`);
  for (const length of [30, 60, 90, 120, 150, 200, 300]) {
    let off = 0;
    let shape = 0;
    let free = 0;
    let ms = 0;
    const family = FAMILIES.map(() => [0, 0]);
    for (let seed = 1; seed <= SEEDS; seed++) {
      t = performance.now();
      const steps = scramble(seed, length);
      ms += performance.now() - t;
      const s = SunminxState.solved();
      for (const step of steps) s.carry(step.move, step.moving);
      free += s.freeFaces().length;
      off += s.wrongStickers();
      PIECES.forEach((p, id) => {
        const f = FAMILIES.findIndex((name) => SHAPES[p.shape].name.startsWith(name));
        s.stickerNormals(id).forEach((n, i) => {
          if (!FACES.some((face) => dot(face.n, n) > 0.999)) shape++;
          if (f < 0) return;
          family[f][0] += dot(n, FACES[p.colors[i]].n) < 0.999 ? 1 : 0;
          family[f][1]++;
        });
      });
    }
    const mean = (v: number) => (v / SEEDS).toFixed(0);
    console.log(
      `${length} | ${mean(off)} | ${family.map(([a, b]) => `${((100 * a) / b).toFixed(0)}%`).join(' | ')} | ${mean(shape)} | ${(free / SEEDS).toFixed(1)} | ${mean(ms)}`,
    );
  }
});
