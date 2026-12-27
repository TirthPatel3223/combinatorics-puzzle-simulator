import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import { TWOS } from '../../src/assorted/families/twos';
import type { AssortedId } from '../../src/assorted/ids';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { INK, buildPieces } from '../../src/assorted/render/csg';
import { scramble, seededRng } from '../../src/assorted/scramble';
import { State } from '../../src/assorted/state';
import { dot, normalize } from '../../src/puzzle/vec';
import { modelOf } from './checks';

/** The state after some moves, all of which must be possible. */
const after = (id: AssortedId, text: string) => {
  const m = modelOf(id);
  const st = State.solved(m);
  for (const move of parseSequence(m, text)) expect(st.apply(resolveMove(st, move)!), `${id}: ${text}`).toBe(true);
  return st;
};
const names = (st: State) => st.free().map((g) => st.model.spec.grips[g].name);

describe('puzzles that turn like a 2x2x2', () => {
  it.each(Object.keys(TWOS) as AssortedId[])('%s: its example can be played', (id) => {
    expect(after(id, modelOf(id).spec.example).isSolved()).toBe(false);
  });

  it.each(['qiyi-sail-2x2', 'xinglun-star-2x2', 'calvins-horror-mirror-2x2', 'lanlan-2x2-dodecahedron', 'zepuzzles-levinstone-2x2'] as const)('%s: four corners a turn, and six times R U R\' U\' solves it', (id) => {
    expect(after(id, 'R').members(modelOf(id).gripNamed('U'))).toHaveLength(4);
    expect(after(id, "R U R' U' R U R' U' R U R' U' R U R' U' R U R' U' R U R' U'").isSolved()).toBe(true);
  });

  it('some keep their shape, some lose it', () => {
    for (const id of ['qiyi-sail-2x2', 'xinglun-star-2x2'] as const) expect(after(id, 'R U F2').inShape(), id).toBe(true);
    for (const id of ['calvins-horror-mirror-2x2', 'lanlan-2x2-dodecahedron', 'zepuzzles-levinstone-2x2'] as const) expect(after(id, 'R').inShape(), id).toBe(false);
    // Half a turn takes a dodecahedron to itself, but not the uneven mirror cube.
    expect(after('lanlan-2x2-dodecahedron', 'R2').inShape()).toBe(true);
    expect(after('calvins-horror-mirror-2x2', 'R2').inShape()).toBe(false);
  });

  it('the Horror Mirror has four stickers of every colour, on the corners of a common 2x2x2', () => {
    const m = modelOf('calvins-horror-mirror-2x2');
    const count = new Map<number, number>();
    const corners = m.pieces.map((p) => [...new Set(p.spots.map((s) => s.color))].sort().join(''));
    for (const c of corners) for (const x of c) count.set(+x, (count.get(+x) ?? 0) + 1);
    expect([...count.values()]).toEqual([4, 4, 4, 4, 4, 4]);
    // White faces yellow, green blue and red orange; no corner is there twice.
    expect(new Set(corners).size).toBe(8);
    for (const c of corners) for (const pair of ['01', '23', '45']) expect(c.includes(pair[0]) && c.includes(pair[1]), c).toBe(false);
  });

  it('the 2x2 FTO turns like a Skewb', () => {
    const st = after('qiyi-2x2-fto', 'UFR');
    // Half of it: three points and four triangles.
    expect(st.members(0).map((i) => st.model.pieces[i].faces.length).sort()).toEqual([1, 1, 1, 1, 4, 4, 4]);
    expect(after('qiyi-2x2-fto', "UFR3 UFL UFL UFL").isSolved()).toBe(true);
  });
});

describe('the Circus House', () => {
  const id = 'diansheng-2x2-house-circus';
  it('turns only its roof and walls until they stand at 45 degrees', () => {
    expect(names(State.solved(modelOf(id)))).toEqual(['U', 'D', 'd']);
    for (const lead of ['d', "d'", 'U d']) expect(names(after(id, lead)), lead).toHaveLength(7);
    expect(after(id, "d R R' d'").isSolved()).toBe(true);
  });
  it('always starts a scramble with that turn, and never uses it again', () => {
    for (let seed = 1; seed < 6; seed++) {
      const own = scramble(modelOf(id), seededRng(seed)).turns.map((t) => t.name);
      expect(own[0]).toBe('d');
      expect(own.slice(1).filter((n) => n.startsWith('d'))).toEqual([]);
    }
  });
});

describe('puzzles whose halves wait for other layers', () => {
  it('Square Wheel: a half is free once the four layers it cuts are offset', () => {
    const id = 'square-wheel-2x2-ji-mod';
    expect(names(State.solved(modelOf(id)))).toEqual(['wU', 'wD', 'wF', 'wB', 'wR', 'wL']);
    expect(names(after(id, 'wU wD wF'))).not.toContain('R');
    expect(names(after(id, 'wU wD wF wB'))).toEqual(expect.arrayContaining(['R', 'L']));
    expect(names(after(id, 'wU wD wF wB'))).not.toContain('U');
    // 15 degrees more and the edges lie across again.
    expect(names(after(id, 'wU2 wD wF wB'))).not.toContain('R');
    // Half of each of the four goes along with the cube's half, besides its own layer.
    const st = after(id, 'wU wD wF wB');
    expect(st.members(st.model.gripNamed('R'))).toHaveLength(4 + 8 + 4 * 4);
  });
  it('WitEden Megaminx: a half is free as long as the lines of four centres match', () => {
    const id = 'witeden-2x2-megaminx';
    const m = modelOf(id);
    const kinds = m.pieces.map((p) => p.sides.slice(0, 12).filter((s) => s === 1).length);
    expect([1, 2, 3].map((k) => kinds.filter((x) => x === k).length)).toEqual([24, 120, 120]);
    expect(names(after(id, 'FU'))).not.toContain('R');
    expect(names(after(id, 'FU'))).toEqual(expect.arrayContaining(['U', 'F']));
    expect(names(after(id, 'FU FU4'))).toContain('R');
    // After a quarter turn four sides are whole, two of them in places the solid does not have.
    expect(names(after(id, 'R')).filter((n) => n.length === 2).sort()).toEqual(['LB', 'LF', 'RD', 'RU']);
    expect(names(after(id, 'R2'))).toHaveLength(18);
  });
  it.each(['square-wheel-2x2-ji-mod', 'witeden-2x2-megaminx'] as const)('%s: scrambles mix halves and layers and never end up stuck', (id) => {
    const m = modelOf(id);
    for (let seed = 20; seed < 32; seed++) {
      const { turns } = scramble(m, seededRng(seed));
      const isHalf = turns.map((t) => m.spec.grips[t.grip].group !== m.spec.wheels);
      expect(isHalf.filter(Boolean)).toHaveLength(m.spec.scramble);
      expect(isHalf.filter((h) => !h).length).toBeGreaterThan(m.spec.scramble / 2);
      // Never the same layer twice running.
      turns.forEach((t, i) => i && expect(t.grip).not.toBe(turns[i - 1].grip));
      const st = State.solved(m);
      for (const t of turns) expect(st.apply(t)).toBe(true);
      expect(st.inShape()).toBe(false);
    }
  });
});

describe('the Dart', () => {
  it('leaves its disc behind when a ring turns, and flips along its split alone', () => {
    const id = 'lefun-2x2-dart';
    const m = modelOf(id);
    expect(State.solved(m).members(0)).toHaveLength(6);
    expect(State.solved(m).members(2)).toHaveLength(7);
    expect(m.spec.grips.filter((g) => Math.abs(dot(g.axis, normalize([0, 1, 0]))) < 0.1)).toHaveLength(1);
    expect(after(id, '/ /').isSolved()).toBe(true);
    expect(after(id, 'U /').inShape()).toBe(true);
  });
});

describe('what the stickerless ones show', () => {
  it.each(['xinglun-star-2x2', 'lefun-2x2-dart', 'witeden-2x2-megaminx'] as const)('%s: every piece only has its own colours, all the way through', async (id) => {
    const wasm = await Module();
    wasm.setup();
    const m = modelOf(id);
    const some = m.pieces.filter((_, i) => i % Math.ceil(m.pieces.length / 24) === 0);
    buildPieces(wasm, m, some).forEach((b, i) => {
      // The ring on a centre is printed in a darker shade.
      const shown = new Set(Array.from(b.paint).filter((f) => f < INK).map((f) => (f < 0 ? 'plastic' : m.spec.colors[m.spec.body[f].color])));
      expect([...shown].sort()).toEqual([...new Set(some[i].spots.map((s) => m.spec.colors[s.color]))].sort());
    });
  });
});
