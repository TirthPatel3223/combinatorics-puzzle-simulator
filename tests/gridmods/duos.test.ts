import { describe, expect, it } from 'vitest';
import type { GridModId } from '../../src/gridmods/ids';
import { type Model as M, Model } from '../../src/gridmods/model';
import { formatTurn, parseTurns } from '../../src/gridmods/notation';
import { reopenerOf } from '../../src/gridmods/reopen';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { checkBodies } from './bodies';

const DUOS = ['wu-duo-axis-cube-ii', 'wu-duo-trapezoid-edge-cube', 'wu-duo-slice-cube', 'wu-duo-hexagonal-cylinder', 'aj-duo-ghost-cube'] as const satisfies readonly GridModId[];
checkBodies(DUOS);

const cellOf = (m: M, i: number) => [0, 1, 2].map((k) => (m.pieces[i].block.lo[k] > 0 ? 1 : m.pieces[i].block.hi[k] < 0 ? -1 : 0));
const sizeOf = (m: M, i: number) => cellOf(m, i).filter(Boolean).length;
/** The halves of the same corner or edge. */
const pairsOf = (m: M) => m.pieces.flatMap((_, i) => m.pieces.flatMap((__, j): [number, number][] => (j > i && String(cellOf(m, i)) === String(cellOf(m, j)) ? [[i, j]] : [])));
const HALF = /^[12][A-Z]$/;

describe.each(DUOS)('%s', (id) => {
  const model = new Model(specOf(id));
  const { grips, lead } = model.spec;
  const halves = grips.flatMap((g, i) => (HALF.test(g.name) ? [i] : []));
  const lined = () => {
    const s = State.solved(model);
    for (const t of lead.flatMap((n) => parseTurns(model, n))) expect(s.apply(t)).toBe(true);
    return s;
  };

  it('has the pieces of a cubic 3×3×5: eight corners and eight edges in halves, four solid edges, six middles', () => {
    const count = (size: number) => model.pieces.filter((_, i) => sizeOf(model, i) === size).length;
    expect([count(3), count(2), count(1)]).toEqual([16, 20, 6]);
    expect(pairsOf(model)).toHaveLength(16);
  });

  it('keeps its half layers shut unless every half lies flat', () => {
    const open = id === 'wu-duo-axis-cube-ii' || id === 'wu-duo-hexagonal-cylinder';
    const s = lined();
    expect(halves).toHaveLength(4);
    for (const g of halves) expect(s.canTurn(g)).toBe(open);
    // The way there is found, and found again after any mess.
    const tool = reopenerOf(model);
    const rng = mulberry32(7);
    for (let n = 0; n < 12; n++) {
      const way = tool.solve(s, rng);
      expect(way.length).toBeLessThanOrEqual(12);
      if (n || !open) expect(halves.some((g) => !s.canTurn(g))).toBe(true);
      for (const t of way) expect(s.apply(t)).toBe(true);
      for (const g of halves) expect(s.canTurn(g)).toBe(true);
      // One quarter turn of a side shuts them.
      const side = tool.faces.find((g) => grips[g].k !== model.spec.thin!.k)!;
      expect(s.apply({ grip: side, steps: 1 })).toBe(true);
      expect(halves.every((g) => s.canTurn(g))).toBe(false);
      for (let i = 0; i < 8; i++) s.apply({ grip: tool.faces[Math.floor(rng() * 6)], steps: 1 });
    }
  });

  it('never blocks a whole layer once it is lined up', () => {
    const s = lined();
    const whole = grips.flatMap((g, i) => (!g.odd && !HALF.test(g.name) ? [i] : []));
    expect(whole).toHaveLength(9);
    const rng = mulberry32(3);
    for (let i = 0; i < 60; i++) {
      for (const g of whole) expect(s.canTurn(g)).toBe(true);
      s.apply({ grip: whole[Math.floor(rng() * 9)], steps: 1 });
    }
  });

  it('scrambles so that halves find new partners as often as by chance, and no two turns in a row are one', () => {
    const pairs = pairsOf(model);
    const partners = new Set<string>();
    let together = 0;
    const seeds = 120;
    for (let seed = 1; seed <= seeds; seed++) {
      const turns = scramble(model, mulberry32(seed));
      expect(turns.length).toBeGreaterThan(50);
      expect(turns.length).toBeLessThan(115);
      expect(turns.filter((t) => HALF.test(grips[t.grip].name)).length).toBeGreaterThan(8);
      expect(turns.slice(0, lead.length).map((t) => formatTurn(model, t))).toEqual(lead);
      for (let i = 1; i < turns.length; i++) expect(turns[i].grip).not.toBe(turns[i - 1].grip);
      const s = State.solved(model);
      for (const t of turns) expect(s.apply(t), formatTurn(model, t)).toBe(true);
      expect(s.isSolved()).toBe(false);
      expect(s.inShape()).toBe(false);
      together += pairs.filter(([a, b]) => s.turnOf(a) === s.turnOf(b)).length / pairs.length / seeds;
      pairs.forEach(([a, b], i) => s.turnOf(a) !== s.turnOf(b) && partners.add(String(i)));
    }
    // One in eight stays or comes back by chance.
    expect(together).toBeGreaterThan(0.08);
    expect(together).toBeLessThan(0.17);
    expect(partners.size).toBe(16);
  });
});

it('the solid edges stay in one piece where a groove makes them look cut', () => {
  for (const id of ['wu-duo-axis-cube-ii', 'wu-duo-trapezoid-edge-cube', 'wu-duo-slice-cube'] as const) {
    const model = new Model(specOf(id));
    const grooved = model.pieces.filter((p) => p.block.body > 0);
    expect(grooved).toHaveLength(2);
    // Two stickers on one side.
    for (const p of grooved) expect(p.faces.length).toBe(2);
  }
});

it('the halves of a piece of the cylinder have one colour', () => {
  const model = new Model(specOf('wu-duo-hexagonal-cylinder'));
  const color = (i: number) => new Set(model.pieces[i].faces.map((f) => model.spec.bodies[model.pieces[i].block.body].faces[f].color));
  for (const [a, b] of pairsOf(model)) expect([...color(a)]).toEqual([...color(b)]);
  expect(model.pieces.filter((_, i) => color(i).has(0)).length).toBe(6 + 4 + 6 + pairsOf(model).filter(([a]) => sizeOf(model, a) === 2 && color(a).has(0)).length);
});
