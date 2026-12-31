import Module from 'manifold-3d';
import { describe, expect, it } from 'vitest';
import type { AssortedId } from '../../src/assorted/ids';
import { ANGLES, CHOPPER_COLORS, CORD_COLORS, STINGRAY_COLORS } from '../../src/assorted/families/axisballs';
import { parseSequence, resolveMove } from '../../src/assorted/notation';
import { buildPieces } from '../../src/assorted/render/csg';
import { stickerOutlines } from '../../src/assorted/render/outline';
import { halvesOf, kindsOf, pairShares, scramble, seededRng, hydrateScramble, type PortableScramble } from '../../src/assorted/scramble';
import { State, invertTurn } from '../../src/assorted/state';
import { gap } from '../../src/assorted/surface';
import { type Vec3, dot, length, mat3Vec, sub } from '../../src/puzzle/vec';
import { readyPieces, readyScrambles } from '../ready';
import { modelOf } from './checks';

const STINGRAY = 'verypuzzle-stingray';
const CORD = 'verypuzzle-cord';
const CHOPPER = 'verypuzzle-crazy-chopper';
const F1 = 'verypuzzle-crazy-chopper-f1';
const ALL: readonly AssortedId[] = [STINGRAY, CORD, CHOPPER, F1];

const after = (id: AssortedId, text: string) => {
  const model = modelOf(id);
  const st = State.solved(model);
  for (const m of parseSequence(model, text)) {
    const turn = resolveMove(st, m);
    expect(turn, `${id} ${text}`).not.toBeNull();
    expect(st.apply(turn!)).toBe(true);
  }
  return st;
};
/** The coloured parts a piece shows, but not what is printed on them. */
const cellsOf = (id: AssortedId, i: number) => {
  const { spec, pieces } = modelOf(id);
  return spec.ink!.filter((c) => !c.level && pieces[i].spots.some((s) => c.sides.every(([q, side]) => gap(q, s.p) * side > 0)));
};
const sizes = (id: AssortedId) => {
  const kinds = kindsOf(modelOf(id));
  return [...new Set(kinds)].map((k) => kinds.filter((x) => x === k).length).sort((a, b) => a - b);
};

describe("VeryPuzzle's balls with a cube's axes", () => {
  it('have the parts on the cards, kind by kind', () => {
    // Middles, corners, edges, petals.
    expect(sizes(STINGRAY)).toEqual([6, 8, 12, 24]);
    // Three kinds of middles, three of overlaps of two layers, one of three (left and right).
    expect(sizes(CORD).reduce((a, b) => a + b)).toBe(146);
    expect(modelOf(CORD).pieces.filter((p) => p.sides.filter((s) => s === -1).length === 3)).toHaveLength(48);
    // 92 on the card, and the six middles.
    expect(modelOf(CHOPPER).count).toBe(92 + 6);
    // Every one of the 24 overlaps of two edges on a face is in three.
    expect(modelOf(F1).count).toBe(modelOf(CHOPPER).count + 48);
  });

  it('have the stickers on the cards, as many of each colour', () => {
    for (const [id, stickers, colours] of [[STINGRAY, 144, 24], [CORD, 204, 12], [CHOPPER, 152, 8], [F1, 200, 8]] as const) {
      const cells = modelOf(id).pieces.flatMap((_, i) => cellsOf(id, i));
      expect(cells, id).toHaveLength(stickers);
      const n = new Map<number, number>();
      for (const c of cells) n.set(c.color!, (n.get(c.color!) ?? 0) + 1);
      expect(n.size).toBe(colours);
      expect(new Set(n.values())).toEqual(new Set([stickers / colours]));
    }
    for (const list of [STINGRAY_COLORS, CORD_COLORS, CHOPPER_COLORS]) expect(new Set(Object.values(list)).size).toBe(Object.keys(list).length);
  });

  it('draw every sticker in one part, a frame with one window, and the marks on top', async () => {
    const wasm = await Module();
    wasm.setup();
    const area = (l: readonly (readonly [number, number])[]) => l.reduce((s, a, i) => s + a[0] * l[(i + 1) % l.length][1] - l[(i + 1) % l.length][0] * a[1], 0) / 2;
    for (const id of ALL) {
      const model = modelOf(id);
      let [frames, marks] = [0, 0];
      model.pieces.forEach((p) => {
        for (const { loops, level } of stickerOutlines(wasm, model, p, 0)) {
          expect(loops.filter((l) => area(l) > 0), id).toHaveLength(1);
          if (loops.length === 2) frames++;
          if (level) marks++;
        }
      });
      // Four on a face's middle, one on every overlap of a face and an edge; a mark on every corner's kite, or on every edge.
      expect([frames, marks], id).toEqual({ [STINGRAY]: [0, 24], [CORD]: [24 + 24, 12], [CHOPPER]: [0, 0], [F1]: [0, 0] }[id as string]);
    }
  });

  it('keep every sticker clear of the cuts beside it', async () => {
    for (const id of ALL) {
      const model = modelOf(id);
      const { border } = model.spec.look;
      const shown: number[] = [];
      (await readyPieces(model, (wasm) => buildPieces(wasm, model, model.pieces))).forEach((b, i) => {
        const points = new Set(b.indices.slice(b.stickersFrom));
        const least = Math.min(...model.pieces[i].sides.flatMap((side, k) => (side ? [Math.min(...[...points].map((v) => gap(model.spec.cuts[k].s, [b.positions[3 * v], b.positions[3 * v + 1], b.positions[3 * v + 2]]) * side))] : [])));
        shown.push(least);
      });
      // No sticker over a groove; only the slimmest get the narrower border.
      expect(Math.min(...shown), id).toBeGreaterThan(border * 0.6);
      expect(shown.filter((x) => x > border * 0.85).length / shown.length, id).toBeGreaterThan(0.6);
    }
  });

  it('turn as the cards say', () => {
    const plain = (id: AssortedId) => [...new Set(modelOf(id).spec.grips.map((g) => `${g.group} ${g.degrees}`))];
    expect(plain(STINGRAY)).toEqual(['Corners 120', 'Edges 180']);
    expect(plain(CORD)).toEqual(['Faces 90', 'Corners 120', 'Edges 180']);
    expect(modelOf(CORD).spec.grips).toHaveLength(26);
    for (const id of [CHOPPER, F1] as const) {
      expect(plain(id)).toEqual(['Faces 90', 'Edges 180']);
      const stops = State.solved(modelOf(id)).stops(modelOf(id).gripNamed('UF'), 1).map((s) => (s.angle * 180) / Math.PI);
      const jumble = (Math.acos(1 / 3) * 180) / Math.PI;
      [jumble, 180 - jumble, 180, 180 + jumble, 360 - jumble].forEach((want, i) => expect(stops[i]).toBeCloseTo(want, 4));
      expect(after(id, 'UF+').inShape()).toBe(false);
      expect(after(id, "U UF R UR F'").inShape()).toBe(true);
    }
    for (const id of [STINGRAY, CORD] as const) expect(after(id, modelOf(id).spec.example).inShape()).toBe(true);
  });

  it('never move the middles of the Stingray', () => {
    const model = modelOf(STINGRAY);
    const middles = model.pieces.flatMap((p, i) => (p.center.filter((x) => Math.abs(x) > 1e-3).length === 1 ? [i] : []));
    expect(middles).toHaveLength(6);
    const st = State.solved(model);
    for (const t of scramble(model, seededRng(4)).turns) st.apply(t);
    for (const i of middles) expect(st.orientation(i)).toBe(0);
  });

  it('carry the extra cuts of the F1 by jumbling turns of its edges', () => {
    const { spec } = modelOf(F1);
    const axisOf = (k: number): Vec3 => {
      const { s } = spec.cuts[k];
      if (s.kind !== 'lathe') throw new Error('not a cone');
      return s.a;
    };
    const st = State.solved(modelOf(F1));
    // Where the turns of any edge to its first stop, either way, take the 18 plain cuts.
    const carried = spec.grips.flatMap((g, i) => (g.group === 'Edges' ? ([1, -1] as const).flatMap((dir) => {
      const m = modelOf(F1).table.get(st.stops(i, dir)[0].turn.rotId);
      return Array.from({ length: 18 }, (_, k) => ({ from: i, axis: mat3Vec(m, axisOf(k)) }));
    }) : []));
    const extra = Array.from({ length: 48 }, (_, k) => 18 + k);
    expect(spec.cuts).toHaveLength(18 + 48);
    for (const k of extra) {
      const by = new Set(carried.filter(({ axis }) => length(sub(axis, axisOf(k))) < 1e-6).map(({ from }) => from));
      // From either of the two edges that overlap there.
      expect(by.size).toBeGreaterThanOrEqual(2);
    }
    // On the ball they cross the middle of the overlap 39 - 19.47 and 70.53 - 39 degrees from the middle of the face.
    const crossing = (k: number) => {
      const f = axisOf(spec.cuts[k].within![2][0]);
      const angle = (Math.acos(dot(axisOf(k), f)) * 180) / Math.PI;
      return Math.abs(angle - ANGLES.chopper.face);
    };
    expect(new Set(extra.map((k) => crossing(k).toFixed(2)))).toEqual(new Set(['19.53', '31.53']));
  });

  it.each(ALL)('mixes %s: no kind of part stays together or at home, over ten scrambles', (id) => {
    const model = modelOf(id);
    const kinds = kindsOf(model);
    const halves = halvesOf(model).filter(([a, b]) => kinds[a] !== kinds[b] || id === F1);
    const turned = model.pieces.map(() => 0);
    let apart = 0;
    const seeds = Array.from({ length: 10 }, (_, i) => i + 1);
    // Most of them are those that the page plays first.
    const found = readyScrambles<PortableScramble>(id, seeds.length - 1);
    for (const seed of seeds) {
      const st = State.solved(model);
      const { turns } = found?.[seed - 2] ? hydrateScramble(model, found[seed - 2]) : scramble(model, seededRng(seed));
      for (const t of turns) expect(st.apply(t)).toBe(true);
      model.pieces.forEach((_, i) => (turned[i] += st.orientation(i) ? 1 : 0));
      if (id === F1) apart += halves.filter(([a, b]) => st.orientation(a) !== st.orientation(b)).length / halves.length;
      if (id === CORD) expect(Math.max(...pairShares(st).map((p) => p.share))).toBeLessThan(0.75);
      for (const t of [...turns].reverse()) st.apply(invertTurn(model, t));
      expect(st.isSolved()).toBe(true);
    }
    // Everything but the Stingray's middles moves in some scramble.
    expect(turned.filter((n) => !n)).toHaveLength(id === STINGRAY ? 6 : 0);
    if (id === F1) expect(apart / seeds.length).toBeGreaterThan(0.4);
  });
});
