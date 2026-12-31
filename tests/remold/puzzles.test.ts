import { describe, expect, it } from 'vitest';
import { REMOLDS, type RemoldId } from '../../src/remold/ids';
import { type Model, modelOf } from '../../src/remold/model';
import { formatTurn, parseTurns } from '../../src/remold/notation';
import { mulberry32, scramble } from '../../src/remold/scramble';
import { specOf } from '../../src/remold/specs';
import { State, type Turn, invertTurn, stepsOf } from '../../src/remold/state';
import { readyScrambles } from '../ready';

/** Pieces, those that can be seen, stickers (0 on puzzles of coloured plastic), and the turns that are free in the solved puzzle. */
const FACTS: Record<RemoldId, readonly [pieces: number, outside: number, stickers: number, free: string]> = {
  'qj-skewb-diamond': [14, 14, 32, 'all'],
  'qj-tetrakaidecahedron': [14, 14, 38, 'all'],
  'qj-skewb-ultimate': [14, 14, 48, 'all'],
  'mefferts-skewb-xtreme': [14, 14, 102, 'all'],
  'qiyi-twisty-skewb': [14, 14, 34, 'all'],
  'moyu-fisher-skewb': [14, 14, 0, 'all'],
  'lee-mirror-skewb': [14, 14, 38, 'all'],
  'fangcun-ghost-skewb': [14, 14, 36, 'UFR DBL ufr'],
  'mf8-skewskewb': [14, 14, 30, 'all'],
  'qiyi-sail-skewb': [14, 14, 30, 'all'],
  'z-pillowed-skewb': [14, 14, 30, 'all'],
  'qj-skewb-dodecahedron': [14, 14, 48, 'all'],
  'qj-skewb-megaminx': [27, 26, 72, 'all'],
  'galaxy-icosaminx': [63, 62, 140, 'all'],
  'ghost-megaminx': [63, 62, 130, 'BR L DR DBL dr br'],
  'ghost-gigaminx': [301, 242, 353, 'U DR DBL 2U 2DR 2DBL u 2u dr 2dr dbl 2dbl'],
  'lee-mirror-kilominx': [20, 20, 60, 'all'],
  'evgeniy-bubbleminx': [63, 62, 132, 'all'],
  'calvins-bai-niao': [63, 62, 122, 'all'],
  'megaminx-barrel-v1': [20, 20, 30, 'all'],
  'megaminx-barrel-v2': [20, 20, 30, 'all'],
  conaminx: [12, 11, 0, 'all'],
  'ahsoka-megaminx-ball': [63, 62, 62, 'all'],
  'traiphums-dinomorphix': [20, 16, 16, 'all'],
  'lefun-ghost-pyraminx': [14, 14, 27, 'U u'],
  'shengshou-mirror-pyraminx': [15, 14, 28, 'all'],
  'yuxin-penrose-pyraminx': [15, 14, 26, 'all'],
  'mefferts-pillowed-pyraminx': [15, 14, 36, 'all'],
  'fanxin-pyraminx-v1': [8, 8, 0, 'all'],
  'fanxin-pyraminx-v2': [10, 10, 0, 'all'],
  'fanxin-pyraminx-v3': [14, 14, 0, 'all'],
  'qiyi-skewb': [14, 14, 30, 'all'],
  'lanlan-master-skewb': [58, 50, 78, 'all'],
  'lanlan-curvy-rhombohedron': [14, 14, 30, 'all'],
  'qiyi-super-ivy': [86, 42, 0, 'all'],
  'qiyi-dimension-ivy': [16, 10, 18, 'all'],
  'mf8-dino-cube': [21, 12, 24, 'all'],
  'moyu-redi-cube': [21, 20, 48, 'all'],
  'mfjs-barrel-redi': [20, 20, 0, 'all'],
  'lanlan-rex-cube': [51, 42, 54, 'all'],
  'aj-red-cotton': [61, 60, 0, 'all'],
  'evgeniy-curvy-dino': [21, 21, 54, 'all'],
  'evgeniy-pillow-dino': [21, 12, 24, 'all'],
  'evgeniy-void-dino': [21, 12, 24, 'all'],
  'mf8-dino-cylinder': [21, 20, 28, 'all'],
  'calvins-flat-dino': [21, 12, 0, 'all'],
  'dayan-dino-skewb': [38, 28, 48, 'all'],
  'dayan-master-f-skewb': [201, 133, 161, 'all'],
  'lanlan-squished-skewb': [14, 14, 30, 'all'],
  'lanlan-x-skewb': [14, 14, 22, 'all'],
  'lanlan-grid-skewb': [14, 14, 34, 'all'],
  'lanlan-phoenix-eyes': [14, 14, 54, 'all'],
  'lanlan-nested-cube': [14, 14, 30, 'all'],
  'qiyi-dimension-skewb': [14, 14, 30, 'all'],
  'yuxin-8-petals': [21, 20, 0, 'all'],
  'mf8-unicorn-cube': [51, 50, 90, 'all'],
  'aj-bubble-skewb': [11, 10, 18, 'all'],
  'mfjs-maple-leaf-skewb': [62, 62, 0, 'UFR UBL UBR UFL DFL DBR DBL DFR UFRh UBLh UBRh UFLh DFLh DBRh DBLh DFRh'],
  'mfjs-double-skewb': [20, 20, 0, 'all'],
  'ze-domino-skewb': [10, 10, 26, 'all'],
  'ze-circle-compy': [75, 74, 102, 'all'],
  'lanlan-4-corners': [87, 86, 126, 'all'],
  'pitcher-4-corner': [35, 35, 60, 'all'],
  'pitcher-octo-star': [87, 86, 114, 'all'],
  'qiyi-pentacle': [93, 86, 114, 'U Ro Lo Uo Do Fo Bo'],
  'manqube-icosahedron-skewb': [14, 14, 70, 'all'],
  'manqube-curvy-octahedron-megaminx': [63, 62, 104, 'all'],
  'manqube-rhombic-kilominx': [20, 20, 36, 'all'],
  'lee-pyramid-pentahedron-tower-fisher': [14, 14, 33, 'all'],
  'manish-megaminx-mirror': [63, 62, 132, 'all'],
  'manish-kilohexaminx-mirror': [20, 20, 38, 'all'],
  'manish-hexaminx-ghost': [63, 62, 100, 'R BR L D d l'],
  'manish-curvy-copter-mirror': [44, 44, 88, 'all'],
  'manish-curvy-copter-ghost': [44, 44, 80, 'UR DL dl ur'],
  'manish-rhomdo-ghost-skewb': [14, 14, 46, 'UFR DBL dbl'],
  'ji-ghost-fto': [58, 50, 114, 'UFR DBL 2UFR ufr dbl'],
};

/** Puzzles whose layers block each other at times. All others never jam, whatever is turned. */
const BLOCKS: readonly RemoldId[] = ['mf8-unicorn-cube', 'mfjs-maple-leaf-skewb', 'lanlan-4-corners', 'pitcher-4-corner', 'pitcher-octo-star', 'qiyi-pentacle', 'manish-curvy-copter-mirror', 'manish-curvy-copter-ghost'];

const run = (model: Model, state: State, turns: readonly Turn[]) => {
  for (const t of turns) {
    const turn = state.settled(t);
    if (!turn || !state.apply(turn)) expect.fail(`${formatTurn(model, t)} is blocked`);
  }
};

describe.each(REMOLDS.map((p) => [p.id] as const))('%s', (id) => {
  const model = modelOf(specOf(id));
  const { grips, lead } = model.spec;

  it('has its pieces and starts with the right turns free', () => {
    const state = State.solved(model);
    const free = grips.filter((_, i) => state.canTurn(i)).map((g) => g.name);
    expect([model.pieces.length, model.outside.length, model.stickerCount, free.length === grips.length ? 'all' : free.join(' ')]).toEqual(FACTS[id]);
    expect(state.isSolved()).toBe(true);
    expect(model.spec.id).toBe(id);
  });

  if (BLOCKS.includes(id)) it('has layers that block each other in every scramble', () => {
    for (const seed of [1, 2, 3]) {
      const state = State.solved(model);
      const blocked = new Set<number>();
      for (const t of scramble(model, mulberry32(seed))) {
        expect(state.canTurn(t.grip)).toBe(true);
        state.apply(t);
        grips.forEach((_, i) => state.canTurn(i) || blocked.add(i));
      }
      expect(blocked.size).toBeGreaterThan(grips.length / 5);
    }
  });
  else it('never blocks once the solved shape is lined up: nothing jumbles', () => {
    const state = State.solved(model);
    run(model, state, lead.flatMap((n) => parseTurns(model, n)));
    const main = grips.flatMap((g, i) => (g.odd ? [] : [i]));
    const free = () => main.filter((i) => !state.canTurn(i)).map((i) => grips[i].name);
    expect(free()).toEqual([]);
    const rng = mulberry32(7);
    for (let k = 0; k < 25; k++) {
      expect(state.apply({ grip: main[Math.floor(rng() * main.length)], steps: 1 })).toBe(true);
      expect(free()).toEqual([]);
    }
  });

  it('comes round after whole turns, and undoes every scramble', () => {
    const start = State.solved(model);
    run(model, start, lead.flatMap((n) => parseTurns(model, n)));
    grips.forEach((g, grip) => {
      if (g.odd || !g.degrees || !start.canTurn(grip)) return;
      const s = start.clone();
      for (let i = 0; i < stepsOf(g); i++) expect(s.apply({ grip, steps: 1 })).toBe(true);
      expect(s.key()).toBe(start.key());
    });
    const seen = new Set<string>();
    // Where finding one takes long, those that the page plays first, and one new one.
    const found = readyScrambles<Turn[]>(id, 11);
    for (let seed = 1; seed <= 12; seed++) {
      const turns = found?.[seed - 2] ?? scramble(model, mulberry32(seed));
      expect(turns.length).toBeGreaterThanOrEqual(model.spec.scramble * (model.spec.recipe ? 0.6 : 1));
      turns.forEach((t, i) => i && expect(t.grip).not.toBe(turns[i - 1].grip));
      const s = State.solved(model);
      run(model, s, turns);
      expect(s.isSolved()).toBe(false);
      seen.add(s.key());
      const again = State.solved(model);
      run(model, again, parseTurns(model, turns.map((t) => formatTurn(model, t)).join(' ')));
      model.pieces.forEach((_, i) => again.matrix(i).forEach((x, k) => Math.abs(x - s.matrix(i)[k]) < 1e-4 || expect.fail(`piece ${i} stands differently when the scramble is read back`)));
      run(model, s, [...turns].reverse().map(invertTurn));
      expect(s.key()).toBe(State.solved(model).key());
      expect(s.isSolved()).toBe(true);
    }
    expect(seen.size).toBe(12);
  });
});
