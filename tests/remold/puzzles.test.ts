import { describe, expect, it } from 'vitest';
import { REMOLDS, type RemoldId } from '../../src/remold/ids';
import { Model } from '../../src/remold/model';
import { formatTurn, parseTurns } from '../../src/remold/notation';
import { mulberry32, scramble } from '../../src/remold/scramble';
import { specOf } from '../../src/remold/specs';
import { State, type Turn, invertTurn, stepsOf } from '../../src/remold/state';

/** Pieces, those that can be seen, stickers (0 on puzzles of coloured plastic), and the turns that are free in the solved puzzle. */
const FACTS: Record<RemoldId, readonly [pieces: number, outside: number, stickers: number, free: string]> = {
  'qj-skewb-diamond': [14, 14, 32, 'all'],
  'qj-skewb-ultimate': [14, 14, 48, 'all'],
  'mefferts-skewb-xtreme': [14, 14, 102, 'all'],
  'qiyi-twisty-skewb': [14, 14, 34, 'all'],
  'moyu-fisher-skewb': [14, 14, 0, 'all'],
  'lee-mirror-skewb': [14, 14, 41, 'all'],
  'fangcun-ghost-skewb': [14, 14, 36, 'UFR DBL ufr'],
  'mf8-skewskewb': [14, 14, 30, 'all'],
  'qiyi-sail-skewb': [14, 14, 30, 'all'],
  'z-pillowed-skewb': [14, 14, 30, 'all'],
  'qj-skewb-dodecahedron': [14, 14, 48, 'all'],
  'qj-skewb-megaminx': [27, 26, 72, 'all'],
  'galaxy-icosaminx': [63, 62, 140, 'all'],
  'ghost-megaminx': [63, 62, 137, 'BR L DR DBL dr br'],
  'ghost-gigaminx': [304, 242, 371, 'U DR DBL 2U 2DR 2DBL u 2u dr 2dr dbl 2dbl'],
  'lee-mirror-kilominx': [20, 20, 60, 'all'],
  'evgeniy-bubbleminx': [63, 62, 132, 'all'],
  'calvins-bai-niao': [63, 62, 122, 'all'],
  'megaminx-barrel-v1': [20, 20, 30, 'all'],
  'megaminx-barrel-v2': [20, 20, 30, 'all'],
  conaminx: [12, 11, 0, 'all'],
  'ahsoka-megaminx-ball': [63, 62, 62, 'all'],
  'traiphums-dinomorphix': [20, 16, 16, 'all'],
  'lefun-ghost-pyraminx': [14, 14, 28, 'U u'],
  'shengshou-mirror-pyraminx': [15, 14, 28, 'all'],
  'yuxin-penrose-pyraminx': [15, 14, 26, 'all'],
  'mefferts-pillowed-pyraminx': [15, 14, 36, 'all'],
  'fanxin-pyraminx-v1': [8, 8, 0, 'all'],
  'fanxin-pyraminx-v2': [10, 10, 0, 'all'],
  'fanxin-pyraminx-v3': [14, 14, 0, 'all'],
};

const run = (model: Model, state: State, turns: readonly Turn[]) => {
  for (const t of turns) if (!state.apply(t)) expect.fail(`${formatTurn(model, t)} is blocked`);
};

describe.each(REMOLDS.map((p) => [p.id] as const))('%s', (id) => {
  const model = new Model(specOf(id));
  const { grips, lead } = model.spec;

  it('has its pieces and starts with the right turns free', () => {
    const state = State.solved(model);
    const free = grips.filter((_, i) => state.canTurn(i)).map((g) => g.name);
    expect([model.pieces.length, model.outside.length, model.stickerCount, free.length === grips.length ? 'all' : free.join(' ')]).toEqual(FACTS[id]);
    expect(state.isSolved()).toBe(true);
    expect(model.spec.id).toBe(id);
  });

  it('never blocks once the solved shape is lined up: nothing jumbles', () => {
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
      if (g.odd) return;
      const s = start.clone();
      for (let i = 0; i < stepsOf(g); i++) expect(s.apply({ grip, steps: 1 })).toBe(true);
      expect(s.key()).toBe(start.key());
    });
    const seen = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const turns = scramble(model, mulberry32(seed));
      expect(turns.length).toBeGreaterThanOrEqual(model.spec.scramble);
      turns.forEach((t, i) => i && expect(t.grip).not.toBe(turns[i - 1].grip));
      const s = State.solved(model);
      run(model, s, turns);
      expect(s.isSolved()).toBe(false);
      seen.add(s.key());
      const again = State.solved(model);
      run(model, again, parseTurns(model, turns.map((t) => formatTurn(model, t)).join(' ')));
      expect(again.key()).toBe(s.key());
      run(model, s, [...turns].reverse().map(invertTurn));
      expect(s.key()).toBe(State.solved(model).key());
      expect(s.isSolved()).toBe(true);
    }
    expect(seen.size).toBe(12);
  });
});
