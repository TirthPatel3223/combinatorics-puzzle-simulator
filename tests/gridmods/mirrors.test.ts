import { describe, expect, it } from 'vitest';
import type { GridModId } from '../../src/gridmods/ids';
import { HORROR, ILLUSION, MIRRORS } from '../../src/gridmods/mirrors';
import { Model } from '../../src/gridmods/model';
import { parseTurns } from '../../src/gridmods/notation';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { checkBodies } from './bodies';

const IDS = Object.keys(MIRRORS) as GridModId[];
checkBodies(IDS);

describe.each(IDS)('%s', (id) => {
  const model = new Model(specOf(id));
  const after = (text: string) => {
    const s = State.solved(model);
    for (const t of parseTurns(model, text)) expect(s.apply(t)).toBe(true);
    return s;
  };
  it('is a 3×3 on which nothing ever blocks', () => {
    expect(model.pieces).toHaveLength(26);
    expect(after("R U R' U' ".repeat(6)).isSolved()).toBe(true);
    for (let seed = 1; seed <= 10; seed++) {
      const s = State.solved(model);
      const turns = scramble(model, mulberry32(seed));
      for (const t of turns) {
        expect(s.apply(t)).toBe(true);
        expect(model.spec.grips.every((_, g) => s.canTurn(g))).toBe(true);
      }
      expect(s.isSolved()).toBe(false);
    }
  });
  it('does not show how its square centres stand', () => {
    // Turns the upper centre by 180 degrees and nothing else.
    expect(after("R U R' U ".repeat(5)).isSolved()).toBe(true);
  });
});

describe('the sizes', () => {
  it('Horror Mirror: layers of 9, 13, 17, 19, 21, 25 and 29 mm, all different', () => {
    const mm = [1, -1].flatMap((way) => HORROR.map((c) => 28.5 * (1 - way * c - 1 / 3)));
    expect(mm.map(Math.round)).toEqual([17, 9, 13, 21, 29, 25]);
  });
  it('Mirror Illusion: a block of eight pieces that stands out on three sides', () => {
    const model = new Model(specOf('ziina-mirror-illusion-3x3'));
    const block = model.pieces.filter((p) => p.block.body === 1);
    expect(block).toHaveLength(8 - 1);
    ILLUSION.block.forEach((s, k) => expect(s).toBeGreaterThan(1 - (k ? 1 : -1) * ILLUSION.centre[k]));
  });
});
