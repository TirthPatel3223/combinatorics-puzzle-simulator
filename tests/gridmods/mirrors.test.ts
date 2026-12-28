import { describe, expect, it } from 'vitest';
import type { GridModId } from '../../src/gridmods/ids';
import { HORROR, ILLUSION, MIRRORS } from '../../src/gridmods/mirrors';
import { Model } from '../../src/gridmods/model';
import { parseTurns } from '../../src/gridmods/notation';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { gap, normalAt } from '../../src/gridmods/surface';
import { type Vec3, dot, scale } from '../../src/puzzle/vec';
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
  it('Mirror Illusion: eight silver pieces that stand out of the gold on three sides', () => {
    const model = new Model(specOf('ziina-mirror-illusion-3x3'));
    const silver = model.pieces.filter((p) => p.block.body === 1);
    expect(silver).toHaveLength(8 - 1);
    ILLUSION.silver.forEach((s, k) => expect(s).toBeGreaterThan(1 - (k ? 1 : -1) * ILLUSION.centre[k]));
  });
});

/** In its other solution every side of the Horror Mirror has one colour: each piece can stand where its colours belong. */
it('Horror Mirror can be solved by colour, from the solved shape, by turns alone', () => {
  const model = new Model(specOf('calvins-horror-mirror-3x3x3-cube'));
  const { faces } = model.spec.bodies[0];
  const home: readonly Vec3[] = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [0, 0, 1], [0, 0, -1], [-1, 0, 0]];
  // The colours, in the order of the spec (white, yellow, red, orange, green, blue), and the side each belongs on.
  const side = [home[1], home[0], home[5], home[2], home[3], home[4]];
  const stickers = model.pieces.map((p) => {
    const at = p.block.lo.map((lo, k) => (lo < -1 && p.block.hi[k] < 0 ? -1 : p.block.hi[k] > 1 && lo > 0 ? 1 : 0));
    return at.flatMap((v, k) => {
      if (!v) return [];
      const n = [0, 1, 2].map((j) => (j === k ? v : 0)) as unknown as Vec3;
      const f = faces.find((q) => dot(normalAt(q.s, n), n) > 0.99 && (q.only ?? []).every((o) => gap(o, scale(at as unknown as Vec3, 2 / 3)) < 0))!;
      return [{ n, to: side[f.color] }];
    });
  });
  const spots = stickers.map((s) => s.reduce<Vec3>((a, { to }) => [a[0] + to[0], a[1] + to[1], a[2] + to[2]], [0, 0, 0]).join());
  // The pieces fill the 26 places, each once.
  expect(new Set(spots).size).toBe(26);
  const from = stickers.map((s) => s.reduce<Vec3>((a, { n }) => [a[0] + n[0], a[1] + n[1], a[2] + n[2]], [0, 0, 0]).join());
  const goes = spots.map((x) => from.indexOf(x));
  const odd = (kind: number) => {
    const own = stickers.flatMap((s, i) => (s.length === kind ? [i] : []));
    let cycles = 0;
    const seen = new Set<number>();
    for (const i of own) {
      if (seen.has(i)) continue;
      cycles++;
      for (let k = i; !seen.has(k); k = goes[k]) seen.add(k);
    }
    return (own.length - cycles) % 2;
  };
  expect(odd(3)).toBe(odd(2));
  // Corners: how far each is twisted against the up-down axis, all together a multiple of three. No corner is mirrored.
  let twist = 0;
  stickers.forEach((s) => {
    if (s.length !== 3) return;
    const det = (k: 'n' | 'to') => dot(s[0][k], [s[1][k][1] * s[2][k][2] - s[1][k][2] * s[2][k][1], s[1][k][2] * s[2][k][0] - s[1][k][0] * s[2][k][2], s[1][k][0] * s[2][k][1] - s[1][k][1] * s[2][k][0]]);
    expect(det('n')).toBe(det('to'));
    const up = (k: 'n' | 'to') => s.findIndex((x) => x[k][1] !== 0);
    const hand = det('n');
    twist += ((up('to') - up('n')) * hand + 3) % 3;
  });
  expect(twist % 3).toBe(0);
});
