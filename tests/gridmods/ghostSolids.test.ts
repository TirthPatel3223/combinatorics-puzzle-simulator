import { describe, expect, it } from 'vitest';
import { GHOST_SOLIDS, SOLIDS } from '../../src/gridmods/ghostSolids';
import type { GridModId } from '../../src/gridmods/ids';
import { misfits } from '../../tools/gridmods/misfit';
import { Model } from '../../src/gridmods/model';
import { formatTurn, parseTurns } from '../../src/gridmods/notation';
import { mulberry32, scramble } from '../../src/gridmods/scramble';
import { specOf } from '../../src/gridmods/specs';
import { State } from '../../src/gridmods/state';
import { gap } from '../../src/gridmods/surface';
import { dot } from '../../src/puzzle/vec';

const IDS = Object.keys(GHOST_SOLIDS) as GridModId[];

describe.each(IDS)('%s', (id) => {
  const model = new Model(specOf(id));
  const { spec } = model;
  const n = spec.cuts[0].length + 1;

  it('is a 3×3×3 or 4×4×4 whose layers stand askew until the lead has lined them up', () => {
    expect(model.pieces).toHaveLength(n ** 3 - (n - 2) ** 3);
    const angles = new Set(spec.blocks.map((b) => b.turn ?? 0));
    expect(angles.size).toBe(n);
    expect(spec.lead).toHaveLength(n - 1);
    const s = State.solved(model);
    const plain = spec.grips.flatMap((g, i) => (g.odd ? [] : [i]));
    expect(plain.filter((g) => s.canTurn(g) && spec.grips[g].k !== spec.main)).toEqual([]);
    for (const l of spec.lead) for (const t of parseTurns(model, l)) expect(s.apply(t)).toBe(true);
    for (const g of plain) expect(s.canTurn(g)).toBe(true);
    for (const g of spec.grips) if (g.odd) expect(g.degrees).toBeLessThanOrEqual(90);
  });

  it('has edges and corners of their own shape: none fits where another one belongs, or another way round', () => {
    // Small flat centres on a side square to the layers can be near twins (docs/solid-ghosts.md), here and on the real ones.
    // The outer layers of the 4×4 octahedron nearly mirror each other, so there some edges and corners have a twin as well.
    const [edge, corner] = id === 'manqube-4x4-octahedron-ghost' ? [0.005, 0.013] : [0.02, 0.03];
    const outer = (p: number) => { const { lo, hi } = model.pieces[p].block; return [0, 1, 2].filter((k) => !Number.isFinite(lo[k]) || !Number.isFinite(hi[k])).length; };
    const least = [Infinity, Infinity, Infinity];
    for (const m of misfits(model)) least[outer(m.a) - 1] = Math.min(least[outer(m.a) - 1], m.off);
    expect(least[1]).toBeGreaterThan(edge);
    expect(least[2]).toBeGreaterThan(corner);
  });

  it('is never blocked once lined up, and every scramble moves every piece away from its neighbours', () => {
    const lead = spec.lead.length;
    for (let seed = 1; seed <= 20; seed++) {
      const list = scramble(model, mulberry32(seed));
      expect(list.slice(0, lead).map((t) => formatTurn(model, t))).toEqual(spec.lead);
      const s = State.solved(model);
      list.forEach((t, i) => {
        if (i >= lead) expect(s.free().size).toBe(spec.grips.length);
        expect(s.apply(t)).toBe(true);
      });
      // Every layer has turned.
      expect(new Set(list.slice(lead).map((t) => t.grip)).size).toBeGreaterThan(2 * n);
      // Turned as a whole does not count: hardly any two pieces lie the way they did to each other.
      const ways = new Map<number, number>();
      model.pieces.forEach((_, p) => ways.set(s.turnOf(p), (ways.get(s.turnOf(p)) ?? 0) + 1));
      expect(Math.max(...ways.values())).toBeLessThan(0.4 * model.pieces.length);
    }
  });

  it('counts the stickers it shows', () => {
    // A sticker for every side of the body that a piece reaches.
    const { faces } = spec.bodies[0];
    for (const p of model.pieces) for (const f of p.solid) if ('face' in f.tag) for (const q of f.pts) expect(Math.abs(gap(faces[f.tag.face].s, q))).toBeLessThan(1e-6);
    expect(model.pieces.every((p) => p.faces.length > 0)).toBe(true);
  });
});

it('the solids have the right number of sides, all as far from the middle', () => {
  const count = { prism: 8, dipyramid: 12, octahedron: 8, dodecahedron: 12, icosahedron: 20 } as const;
  for (const [name, sides] of Object.entries(SOLIDS)) {
    const all = sides(1);
    expect(all).toHaveLength(count[name as keyof typeof count]);
    for (const [v] of all) expect(all.some(([w]) => dot(v, w) < -1 + 1e-9)).toBe(true);
    expect(new Set(all.map(([, d]) => d.toFixed(9))).size).toBe(1);
  }
  // Neighbours meet at the solid's own angle.
  const angle = (list: ReturnType<(typeof SOLIDS)['prism']>) => Math.max(...list.slice(1).map(([v]) => dot(v, list[0][0])));
  expect(angle(SOLIDS.octahedron(1))).toBeCloseTo(1 / 3, 9);
  expect(angle(SOLIDS.dodecahedron())).toBeCloseTo(1 / Math.sqrt(5), 9);
  expect(angle(SOLIDS.icosahedron())).toBeCloseTo(Math.sqrt(5) / 3, 9);
});
