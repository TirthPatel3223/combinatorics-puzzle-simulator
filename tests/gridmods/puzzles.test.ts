import { describe, expect, it } from 'vitest';
import { GRID_MODS, type GridModId } from '../../src/gridmods/ids';
import { Model } from '../../src/gridmods/model';
import { formatTurn, parseTurns } from '../../src/gridmods/notation';
import { mulberry32, partners, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State, type Turn, invertTurn, stepsOf } from '../../src/gridmods/state';
import { length, sub } from '../../src/puzzle/vec';
import { lazy } from '../lazy';

/** Pieces, and how many layers are free in the solved puzzle. */
const FACTS: Record<GridModId, readonly [pieces: number, free: number]> = {
  'manqube-3x3-hexagonal-ghost': [26, 5],
  'manqube-3x3-hexagonal-bipyramid-ghost': [26, 5],
  'manqube-4x4-hexagonal-bipyramid-ghost': [56, 7],
  'manqube-3x3-octahedron-ghost': [26, 5],
  'manqube-4x4-octahedron-ghost': [56, 7],
  'manqube-4x4-dodecahedron-ghost': [56, 7],
  'manqube-4x4-icosahedron-ghost': [56, 7],
  'cubestyle-4x4-axis-cube': [56, 12],
  'calvins-4x4-fisher-cube': [56, 12],
  'lefun-4x4-windmill-cube': [56, 12],
  'chester-4x4-windmill-ultimate-cube': [56, 6],
  'calvins-4x4-windmill-cube-extreme': [56, 6],
  'chester-4x4-halfish-cube': [56, 6],
  'chester-4x4-halfish-cube-ii': [56, 6],
  'lee-5x5x5-fisher-cuboid-tiled': [98, 15],
  'diansheng-galaxy-squished-4x4': [56, 12],
  'diansheng-4x4-hexagonal-dipyramid': [56, 12],
  'lee-mirror-4x4x4-cube': [56, 12],
  'lee-mirror-5x5x5-magnetic-cube': [98, 15],
  'lee-mirror-7x7-cube': [218, 21],
  'lee-ghost-cube-4x4': [56, 7],
  'lee-ghost-cube-5x5': [98, 9],
  'lee-ghost-cube-6x6': [152, 11],
  'lee-ghost-cube-7x7': [218, 13],
  'lee-ghost-cube-3x3x2': [18, 3],
  'lee-3x3x2-split-mirror-cube': [26, 6],
  'bump-meson-cube-6x6-xu-mod': [56, 15],
  'lefun-megamorphix': [56, 12],
  'shengshou-gigamorphix': [98, 15],
  'shengshou-6x6-mastermorphix': [152, 18],
  'shengshou-7x7-mastermorphix': [218, 21],
  'shengshou-8x8-mastermorphix': [296, 24],
  'shengshou-9x9-mastermorphix': [386, 27],
  'shengshou-10x10-mastermorphix': [488, 30],
  'chester-4x4-megamorphix-in-cube': [56, 12],
  'calvins-4x4-glassy-house-cube-i': [56, 12],
  'calvins-4x4-inverted-glassy-house-cube-i': [56, 12],
  'calvins-sydney-opera-house-4x4-i': [56, 12],
  'calvins-4x4-inverted-glassy-house-cube-v3': [56, 12],
  'calvins-4x4-inverted-glassy-house-cube-v4': [56, 12],
  'calvins-sydney-opera-house-3x3-v1': [26, 9],
  'calvins-sydney-opera-house-3x3-v2': [26, 9],
  'tony-ufo-cube-5x5': [94, 20],
  'calvins-3x3x5-fisher-barrel-cuboid': [42, 19],
  'calvins-3x3x5-fisher-rocket-v1': [42, 19],
  'calvins-3x3x5-fisher-star-cuboid': [42, 19],
  'calvins-4x4x5-fisher-cuboid-center-shifted': [68, 21],
  'crazybad-4x4x6-fisher-cuboid': [80, 22],
  'sidgman-2x4x6-fisher-cuboid': [48, 18],
  'sidgman-2x4x6-fisher-brick-wall-cube': [48, 14],
  'sidgman-2x4x6-fisher-spiral-cube': [48, 14],
  'hunter-pillowed-2x4x6-cuboid': [48, 18],
  'lefun-3x3x2-pie': [18, 6],
  'zoneden-octic': [74, 15],
  'qiyi-sail-4x4': [56, 12],
  'qiyi-sail-5x5': [98, 15],
  'qiyi-sail-7x7': [218, 21],
  'qiyi-2x2-mirror-cube': [8, 6],
  'fangshi-limcube-2x2-ghost-cube-v1': [8, 3],
  'fangshi-limcube-2x2-ghost-cube-v2': [8, 6],
  'limcube-2x2-ghost-cube': [8, 3],
  'lee-ghost-fisher-2x2': [8, 3],
  'lee-ghost-windmill-2x2': [8, 3],
  'calvins-ghost-heart-2x2': [8, 3],
  'lee-2x2-axis-cube-1': [8, 6],
  'lee-2x2-fisher-cube-1': [8, 6],
  'lee-dual-fisher-2x2': [8, 6],
  'lee-2x2-windmill-cube': [8, 6],
  'ninja-ghost-cube': [26, 5],
  'mefferts-ghost-hedgehog': [26, 5],
  'tony-pineapple-cube': [98, 15],
  'z-3x3-mirror-blocks': [26, 9],
  'yj-fisher-cube': [26, 9],
  'z-axis-cube': [26, 9],
  'yj-windmill-cube': [26, 9],
  'yj-mastermorphix': [26, 9],
  'z-barrel-cube': [26, 9],
  'z-3x3-cylinder': [26, 9],
  'yj-star-cube': [26, 9],
  'maru-octagonal-prism': [26, 9],
  'fanxin-3x3-octahedron': [26, 9],
  'lanlan-3x3-diamond': [26, 9],
  'yj-diamond-cube': [26, 9],
  'diansheng-ufo-cube': [26, 9],
  'lanlan-rhombic-dodecahedron': [56, 12],
  'lanlan-ddr-pillowed-3x3-rhombohedron': [26, 9],
  'z-penrose-3x3': [26, 9],
  'ghost-hand-phoenix-3x3': [26, 9],
  'fangcun-house-cube-i': [26, 9],
  'fangcun-house-cube-ii': [26, 9],
  'fangcun-house-cube-iii': [26, 9],
  'calvins-inverted-house-cube': [26, 9],
  'calvins-monster-house-cube': [26, 9],
  'fanxin-hexagonal-prism': [26, 9],
  'diansheng-3x3-hexagonal-dipyramid': [26, 9],
  'diansheng-3x3-4-corner-hexagonal-dipyramid': [26, 9],
  'calvins-fisher-wall-cube-i': [26, 4],
  'calvins-fisher-wall-cube-ii': [26, 4],
  'calvins-fisher-wall-cube-iii': [26, 4],
  'calvins-windmill-wall-cube-i': [26, 4],
  'calvins-windmill-wall-cube-ii': [26, 4],
  'calvins-windmill-wall-cube-iii': [26, 4],
  'diansheng-blade-cube': [26, 9],
  'diansheng-shield-cube': [26, 9],
  'qiyi-sail-3x3': [26, 9],
  'z-wave-3x3': [26, 9],
  'diansheng-spiral-3x3': [26, 9],
  'diansheng-galaxy-squished-3x3': [26, 9],
  'mfjs-asymmetric-cube': [26, 9],
  'yj-inequilateral-3x3': [26, 9],
  'calvins-irregular-cube': [26, 9],
  'mfjs-geo-cube-a': [26, 9],
  'mfjs-geo-cube-b': [26, 9],
  'mfjs-geo-cube-c': [26, 9],
  'ziina-mirror-illusion-3x3': [26, 9],
  'calvins-horror-mirror-3x3x3-cube': [26, 9],
  'super-fisher-3x3-cube': [26, 9],
  'calvins-lite-super-fisher-cube-v1': [26, 9],
  'calvins-lite-super-fisher-cube-v2': [26, 9],
  'calvins-lite-super-star-cube': [26, 9],
  'wu-duo-axis-cube-ii': [42, 13],
  'wu-duo-trapezoid-edge-cube': [42, 4],
  'wu-duo-slice-cube': [42, 9],
  'wu-duo-hexagonal-cylinder': [42, 13],
  'aj-duo-ghost-cube': [42, 5],
  'lee-axis-cube-5x5': [98, 15],
  'lee-axis-cube-6x6': [152, 18],
  'lee-dual-fisher-5x5': [98, 15],
  'lee-dual-fisher-6x6': [152, 18],
  'lee-6x6-fisher-cuboid': [152, 18],
  'manqube-4x4-burr-mirror': [28, 6],
  'manqube-5x5-burr-mirror': [46, 9],
  'manqube-4x4-curvy-mirror': [56, 12],
  'manqube-4x4-penrose-mirror': [56, 12],
  'lee-super-mirror-4x4': [56, 15],
  'xu-ai-bandaged-mirror-4x4': [32, 6],
  'manqube-3x5x7-axis-cube': [90, 12],
  'manqube-3x5x7-fisher-cube': [90, 12],
  'manqube-3x5x7-mirror-cube': [90, 12],
  'manqube-3x5x7-curvy-mirror-cube': [90, 12],
  'aj-tower-triangle-prism': [12, 7],
  'aj-triangle-domino': [18, 8],
  'aj-triangular-prism': [26, 9],
  'aj-master-triangular-prism': [56, 12],
  'aj-master-hexagonal-prism': [56, 12],
  'aj-master-hexagonal-prism-iii': [56, 12],
  'aj-domino-pyramid': [18, 8],
  'aj-pyramid': [46, 9],
};
/** The share of neighbouring pieces that a scramble may leave together: the Meson Cube is mostly joints. */
const JOINED: Partial<Record<GridModId, number>> = { 'bump-meson-cube-6x6-xu-mod': 0.36 };

const run = (model: Model, state: State, turns: readonly Turn[]) => turns.forEach((t) => expect(state.apply(t), formatTurn(model, t)).toBe(true));

/** Pairs of pieces that lie beside each other in the solved puzzle. */
function pairs(model: Model): [number, number][] {
  const at = model.pieces.map((p) => p.center);
  return at.flatMap((c, i) => at.map((d, j): [number, number] => [length(sub(c, d)), j]).filter(([, j]) => j !== i).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, j]): [number, number] => [i, j]));
}

describe.each(GRID_MODS.map((p) => [p.id] as const))('%s', (id) => {
  const made = lazy(() => {
    const model = new Model(specOf(id));
    const { grips, lead, example } = model.spec;
    const lined = () => {
      const state = State.solved(model);
      run(model, state, lead.flatMap((n) => parseTurns(model, n)));
      return state;
    };
    return { model, grips, lead, example, lined };
  });

  it('has its pieces and starts with the right turns free', () => {
    const { model, grips, lead, lined } = made();
    const [pieces, free] = FACTS[id];
    expect(model.pieces.length).toBe(pieces);
    const state = State.solved(model);
    expect(state.free().size).toBe(free);
    expect(state.isSolved()).toBe(true);
    // The half layers of a Duo cube may still be shut then.
    if (lead.length) expect(lined().free().size).toBe(grips.length - (model.spec.thin ? 4 : 0));
  });

  it('comes round after whole turns, and refuses a blocked one without moving anything', () => {
    const { grips, lined } = made();
    const start = lined();
    grips.forEach((g, grip) => {
      if (g.odd) return;
      const s = start.clone();
      if (!start.canTurn(grip)) {
        expect(s.apply({ grip, steps: 1 })).toBe(false);
        expect(s.key()).toBe(start.key());
        return;
      }
      for (let i = 0; i < stepsOf(g); i++) expect(s.apply({ grip, steps: 1 })).toBe(true);
      expect(s.key()).toBe(start.key());
    });
  });

  it('plays its example', () => {
    const { model, example } = made();
    const s = State.solved(model);
    run(model, s, parseTurns(model, example));
    expect(s.key()).not.toBe(State.solved(model).key());
  });

  it('scrambles by legal turns that mix it, reads them back and undoes them', () => {
    const { model } = made();
    const near = pairs(model);
    let joined = 0;
    const seeds = 6;
    for (let seed = 1; seed <= seeds; seed++) {
      const turns = scramble(model, mulberry32(seed));
      const s = State.solved(model);
      run(model, s, turns);
      expect(s.isSolved()).toBe(false);
      joined += near.filter(([a, b]) => s.turnOf(a) === s.turnOf(b)).length / near.length / seeds;
      const again = State.solved(model);
      run(model, again, parseTurns(model, turns.map((t) => formatTurn(model, t)).join(' ')));
      expect(again.key()).toBe(s.key());
      run(model, s, [...turns].reverse().map(invertTurn));
      expect(s.key()).toBe(State.solved(model).key());
    }
    expect(joined).toBeLessThan(JOINED[id] ?? 0.16);
  });

  it('writes the same algorithms the scramble was given', () => {
    const { model, lined } = made();
    // Every algorithm of the recipe is legal in the solved puzzle, or after the turns that line it up.
    const { recipe } = model.spec;
    recipe?.algorithms.forEach((a) => run(model, lined(), parseTurns(model, a)));
  });
});

it('the Fisher Spiral scramble parts the triangles from the pieces beside them', () => {
  const model = new Model(specOf('sidgman-2x4x6-fisher-spiral-cube'));
  const all = partners(model);
  expect(all).toHaveLength(24);
  for (let seed = 1; seed <= 20; seed++) {
    const s = State.solved(model);
    run(model, s, scramble(model, mulberry32(seed)));
    expect(all.filter(([a, b]) => s.turnOf(a) === s.turnOf(b)).length).toBeLessThan(3);
  }
});
