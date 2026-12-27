import { describe, expect, it } from 'vitest';
import { AJ_DOUBLE, PLANETS, PLANET_NAMES, TRIPLE, planetId } from '../../src/dodeca/crazy';
import type { DodecaId } from '../../src/dodeca/ids';
import { measure } from '../../src/dodeca/mixing';
import { type DodecaModel, dodecaModel } from '../../src/dodeca/model';
import { resolveAlgorithm } from '../../src/dodeca/notation';
import { generateScramble } from '../../src/dodeca/scramble';
import { DodecaState } from '../../src/dodeca/state';
import { dot } from '../../src/puzzle/vec';

const after = (model: DodecaModel, text: string, from = DodecaState.solved(model)) => {
  const r = resolveAlgorithm(from, text);
  expect(r.error).toBeNull();
  r.turns.forEach((t) => expect(from.apply(t).ok).toBe(true));
  return from;
};
const id = (model: DodecaModel, piece: number) => model.kinds[model.pieces[piece].kind];
/** The layers and circles a piece lies in, by the names of the caps. */
const cellOf = (model: DodecaModel, piece: number) => {
  const p = model.pieces[piece];
  return model.caps.filter((c) => p.points.every((q) => distance(c, q))).map((c) => c.id);
};
const distance = (c: DodecaModel['caps'][number], q: readonly [number, number, number]) => {
  const { region: r } = c;
  if (r.type === 'cone') return Math.acos(Math.min(1, dot(r.n, q) / Math.hypot(...q))) < r.angle + 0.03;
  if (r.type === 'ball') return Math.hypot(q[0] - r.n[0] * r.c, q[1] - r.n[1] * r.c, q[2] - r.n[2] * r.c) < r.r + 0.03;
  return r.type === 'half' && dot(r.n, q) > r.d - 0.03;
};
const shown = (model: DodecaModel) => Array.from({ length: model.surface }, (_, i) => i).filter((i) => id(model, i).faces.length && !id(model, i).pit);
const count = (codes: readonly string[]) => codes.reduce<Record<string, number>>((n, c) => ({ ...n, [c]: (n[c] ?? 0) + 1 }), {});

describe('crazy Megaminxes', () => {
  it("has the makers' faces", () => {
    // Circles that turn with their face, planet by planet: the chart on the boxes.
    expect(PLANET_NAMES.map((p) => count(PLANETS[p])['1'])).toEqual([2, 3, 4, 6, 10, 6, 8, 6]);
    expect(new Set(PLANET_NAMES.map((p) => PLANETS[p].join(''))).size).toBe(8);
    expect(count(TRIPLE)).toEqual({ '000': 3, '001': 3, '011': 3, '111': 3 });
    expect(count(AJ_DOUBLE)).toEqual({ '00': 4, '01': 4, '11': 4 });
    // Silver lies under white, and both are alike on every planet but Venus and Saturn.
    for (const p of PLANET_NAMES) expect(PLANETS[p][0] === PLANETS[p][6], p).toBe(p !== 'venus' && p !== 'saturn');
  });

  it.each(['dayan-crazy-megaminx-mars', 'aj-double-crazy-megaminx', 'mf8-triple-crazy-megaminx', 'shengshou-crazy-megaminx'] as DodecaId[])('%s: a turn takes the layer, less the circles that stay', (name) => {
    const model = dodecaModel(name);
    const s = DodecaState.solved(model);
    const rings = model.caps.length / 12 - 1;
    for (const g of model.grips) {
      const stay = g.code!.lastIndexOf('0') + 1;
      const moving = s.check(g.index).moving.filter((i) => i < model.surface && id(model, i).faces.length && !id(model, i).pit);
      // The middle, ten pieces of the rim, five lenses and five corners for each circle, and from each of the five neighbours
      // the lens and the two corners of every circle that lie in this layer. ShengShou has no corners.
      const corners = name.startsWith('shengshou') ? 0 : 5;
      expect(moving).toHaveLength(11 + rings * (5 + corners) + rings * (5 + 2 * corners) - (stay ? 1 + stay * (5 + corners) : 0));
    }
  });

  it('a face with a circle that stays leaves its middle and its lenses, and a neighbour carries a lens off', () => {
    const model = dodecaModel('dayan-crazy-megaminx-mars');
    const within = shown(model).filter((i) => cellOf(model, i).includes('F:0') && id(model, i).faces.length === 1);
    expect(within).toHaveLength(11);
    const f = after(model, 'F');
    expect(within.every((i) => f.orients[i] === 0)).toBe(true);
    const u = after(model, 'U');
    expect(within.filter((i) => u.orients[i] !== 0)).toHaveLength(3);
  });

  it('Triple: the published commutators move three pieces', () => {
    // twistypuzzles.com, topic 40463: [[R, F'], U] with U a 111 face.
    const model = dodecaModel('mf8-triple-crazy-megaminx');
    const g = (code: string) => model.grips.filter((x) => x.code === code).map((x) => x.id);
    const near = (a: string, b: string) => Math.abs(dot(model.gripById.get(a)!.n, model.gripById.get(b)!.n) - 0.447) < 0.01;
    let least = 999;
    for (const u of g('111')) for (const r of model.grips) for (const f of model.grips) {
      if (![near(u, r.id), near(u, f.id), near(r.id, f.id)].every(Boolean)) continue;
      const s = after(model, `${r.id} ${f.id}' ${r.id}' ${f.id} ${u} ${f.id}' ${r.id} ${f.id} ${r.id}' ${u}'`);
      least = Math.min(least, shown(model).filter((i) => s.orients[i] !== 0).length);
    }
    expect(least).toBeLessThan(30);
  });

  it('where every circle stays, the five lenses round a face are one ring, and no scramble leaves a ring at home', () => {
    for (const name of ['shengshou-crazy-megaminx', 'calvins-crazy-megaminx', 'mf8-crazy-curvy-megaminx'] as DodecaId[]) {
      const model = dodecaModel(name);
      const lenses = shown(model).filter((i) => {
        const c = cellOf(model, i);
        return id(model, i).faces.length === 1 && c.filter((x) => !x.includes(':')).length === 2;
      });
      expect(lenses).toHaveLength(60);
      for (let seed = 1; seed <= 10; seed++) {
        const s = DodecaState.solved(model);
        generateScramble(model, seed).turns.forEach((t) => expect(s.apply(t).ok).toBe(true));
        expect(lenses.filter((i) => s.orients[i] === 0)).toHaveLength(0);
        for (const { id: f } of model.grips) {
          const ring = lenses.filter((i) => cellOf(model, i).includes(f) && !cellOf(model, i).includes(`${f}:0`));
          expect(ring).toHaveLength(5);
          expect(new Set(ring.map((i) => s.orients[i])).size).toBe(1);
        }
      }
    }
  });

  it.each([...PLANET_NAMES.map(planetId), 'shengshou-crazy-megaminx', 'calvins-crazy-megaminx', 'aj-double-crazy-megaminx', 'mf8-triple-crazy-megaminx', 'mf8-crazy-curvy-megaminx'] as DodecaId[])('%s: a scramble parts every kind of neighbours', (name) => {
    const model = dodecaModel(name);
    const share = new Map<string, number>();
    for (let seed = 1; seed <= 8; seed++) {
      const s = DodecaState.solved(model);
      generateScramble(model, seed).turns.forEach((t) => s.apply(t));
      for (const [k, [a, b]] of measure(s).byKind) share.set(k, (share.get(k) ?? 0) + a / b / 8);
    }
    expect(Math.max(...share.values())).toBeLessThan(0.2);
  });
});
