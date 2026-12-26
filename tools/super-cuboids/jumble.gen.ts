/**
 * How far out of shape the scrambles of the super cuboids end, next to 500 random turns:
 *   npx vitest run -c tools/super-cuboids/vitest.config.ts jumble --maxWorkers=1 --reporter=verbose --disable-console-intercept
 */
import { it } from 'vitest';
import { SCRAMBLE_RECIPES } from '../../src/cuboids/algorithms';
import { getCuboidSpec } from '../../src/cuboids/catalog';
import { buildCuboidModel } from '../../src/cuboids/model';
import { generateDetailedScramble } from '../../src/cuboids/scramble';
import { outline } from '../../src/cuboids/shape';
import { CuboidState } from '../../src/cuboids/state';
import { mulberry32 } from '../../src/puzzle/moves';

const median = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1];
const pc = (x: number) => `${(100 * x).toFixed(0)} %`;

it('jumble', () => {
  for (const [id, recipe] of Object.entries(SCRAMBLE_RECIPES)) {
    const model = buildCuboidModel(getCuboidSpec(id));
    const [algs, last, whole, touch, rWhole, rTouch]: number[][] = [[], [], [], [], [], []];
    for (let seed = 1; seed <= 16; seed++) {
      const { moves, lastStage } = generateDetailedScramble(model, mulberry32(seed));
      algs.push(lastStage!);
      last.push(moves.length - lastStage!);
      const o = outline(CuboidState.solved(model).applyAll(moves));
      whole.push(o.whole);
      touch.push(o.touching);
      const rng = mulberry32(seed + 99);
      const s = CuboidState.solved(model);
      for (let k = 0; k < 500; k++) {
        const x = s.catalog.primary[Math.floor(rng() * s.catalog.primary.length)];
        const amount = x.quarterAllowed ? ([1, -1, 2] as const)[Math.floor(rng() * 3)] : 2;
        if (s.checkMove(x.token, amount).ok) s.apply({ token: x.token, amount }, false);
      }
      const r = outline(s);
      rWhole.push(r.whole);
      rTouch.push(r.touching);
    }
    console.log(`| ${id} | ${recipe.finish} | ${median(algs)} + ${median(last)} | ${pc(median(rWhole))} / ${pc(median(rTouch))} | ${pc(median(whole))} / ${pc(median(touch))} |`);
  }
});
