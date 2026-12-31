import { describe, expect, it } from 'vitest';
import { SHAPE_MODS, type ShapeModId } from '../../src/shapemods/ids';
import { type Model, modelOf } from '../../src/shapemods/model';
import { formatTurn, parseTurns } from '../../src/shapemods/notation';
import { mulberry32, scramble } from '../../src/shapemods/scramble';
import { specOf } from '../../src/shapemods/specs';
import { State, type Turn, invertTurn, stepsOf } from '../../src/shapemods/state';

/** Pieces, and the turns that are free in the solved puzzle. */
const FACTS: Record<ShapeModId, readonly [pieces: number, free: string]> = {
  'calvins-mirror-square-1': [18, 'U D /'],
  'lee-mirror-square-2': [26, 'U D /'],
  'zepuzzles-ghost-square-0': [10, 'U D u d'],
  'kanyon-ghost-square-1': [18, '/ s'],
  'lee-square-2-barrel': [26, '/ s'],
  'lee-square-2-shift-cube': [26, '/ s'],
  'calvins-mirror-2-layer-super-square-1': [18, 'U D /'],
  'calvins-mirror-2-layer-cheese': [12, 'U D R S L'],
  'slim-pyraminx': [9, 'U L R u l r'],
  pyramonx: [10, 'U L R B'],
  'qiyi-corner-mastermorphix': [14, 'U L R B'],
  'mfjs-container-cube': [14, 'R L F B'],
  'golden-dodecahedron': [14, 'A a'],
  'pillowed-hexaminx': [62, 'UF UB RU LU FR FL BR BL RD LD DF DB'],
  'qiyi-ivy-mastermorphix': [10, 'F L R D'],
  'shengshou-mr-m-square-0': [10, 'U D /'],
  'calvins-square-2': [26, 'U D /'],
  'calvins-square-3-plus-v1': [22, 'U D /'],
  'calvins-square-3-plus-v2': [22, 'U D /'],
  'ylogic-square-4': [38, 'U D /'],
  'square-5-cube-3-layers': [50, 'U D /'],
  'lam-curvy-square-5': [50, 'U D /'],
  'kanyon-square-equal': [18, 'U D /'],
  'kanyon-2x3-square-1': [14, 'U D /'],
  'kanyon-2x2-constrained-square-1': [14, 'U D'],
  'kanyon-bandaged-circle-square-1': [32, 'U D /'],
  'ge-square-8-3-layers': [76, 'U D / \\'],
  'ge-square-5-5-layers': [98, 'U D u d /'],
  'ge-square-5-plus': [38, 'U D / \\'],
  'ge-ghost-square-5-plus': [38, '/ s'],
  'ji-sq1-time-machine': [34, 'U D / u d'],
  'aj-dino-square-1': [10, 'U D /'],
  'ji-ghost-square-golden-egg': [18, '/ s'],
};

const run = (model: Model, state: State, turns: readonly Turn[]) => turns.forEach((t) => expect(state.apply(t), formatTurn(model, t)).toBe(true));

describe.each(SHAPE_MODS.map((p) => [p.id] as const))('%s', (id) => {
  const model = modelOf(specOf(id));
  const { grips, circle, loose } = model.spec;
  /** Of the three slices one or two always meet a wide wedge. */
  const shut = id === 'ge-square-5-plus' ? 1 : id === 'ge-ghost-square-5-plus' ? 2 : 0;
  // Here half a step frees the slice; and the fused corners hold both circles.
  const lead = id === 'kanyon-2x2-constrained-square-1' ? ['(0,-0.5)'] : model.spec.lead;

  it('has its pieces and starts with the right turns free', () => {
    const [pieces, free] = FACTS[id];
    expect(model.pieces.length).toBe(pieces);
    const state = State.solved(model);
    expect(grips.filter((_, i) => state.canTurn(i)).map((g) => g.name).join(' ')).toBe(free);
    expect(state.isSolved()).toBe(true);
  });

  it('lets everything turn once the solved shape is lined up', () => {
    const state = State.solved(model);
    run(model, state, lead.flatMap((n) => parseTurns(model, n)));
    expect(state.free().size).toBe(circle && !loose ? 3 : grips.length - shut);
  });

  it('comes round after whole turns, and undoes every scramble', () => {
    const start = State.solved(model);
    run(model, start, lead.flatMap((n) => parseTurns(model, n)));
    grips.forEach((g, grip) => {
      if (g.odd || !start.canTurn(grip)) return;
      const s = start.clone();
      for (let i = 0; i < stepsOf(g); i++) expect(s.apply({ grip, steps: 1 })).toBe(true);
      expect(s.key()).toBe(start.key());
    });
    for (let seed = 1; seed <= 12; seed++) {
      const turns = scramble(model, mulberry32(seed));
      const s = State.solved(model);
      run(model, s, turns);
      expect(s.isSolved()).toBe(false);
      const again = State.solved(model);
      run(model, again, parseTurns(model, turns.map((t) => formatTurn(model, t)).join(' ')));
      expect(again.key()).toBe(s.key());
      run(model, s, [...turns].reverse().map(invertTurn));
      expect(s.key()).toBe(State.solved(model).key());
    }
  });
});
