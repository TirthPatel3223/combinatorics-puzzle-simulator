import { describe, expect, it } from 'vitest';
import { DODECA_IDS, type DodecaId } from '../../src/dodeca/ids';
import { measure } from '../../src/dodeca/mixing';
import { dodecaModel } from '../../src/dodeca/model';
import { notate, resolveAlgorithm, resolveTurn } from '../../src/dodeca/notation';
import { algorithmsOf, generateScramble } from '../../src/dodeca/scramble';
import { DodecaState, invertTurn, spotsOf, turnMatrix } from '../../src/dodeca/state';
import { dot } from '../../src/puzzle/vec';

const deg = (r: number) => (r * 180) / Math.PI;
/** Pieces that show colour, coloured areas, turning parts, and the angles one of them stops at. */
const FACTS: Record<DodecaId, readonly [number, number, number, readonly number[]]> = {
  'pyraminx-crystal': [50, 120, 12, [72, 144]],
  'mf8-starminx-1': [62, 132, 20, [120]],
  'mf8-starminx-2': [102, 132, 12, [72, 144]],
  'mf8-curvy-starminx': [122, 192, 12, [72, 144]],
  'evgeniy-curvy-megaminx': [62, 132, 12, [72, 144]],
  'meilong-rediminx': [62, 132, 20, [120]],
  'mf8-bauhinia-rex-dodecahedron': [162, 192, 20, [44.48, 75.52, 120, 164.48]],
  'mf8-bauhinia-ball': [182, 252, 20, [44.48, 75.52, 120, 164.48]],
  // Its hexagon stops every 12 degrees.
  'verypuzzle-megaminx-ball-c1': [66, 126, 12, Array.from({ length: 15 }, (_, i) => 12 * (i + 1))],
  'mf8-helicopter-dodecahedron': [122, 192, 30, [63.43, 116.57, 180]],
  'mf8-helicopter-ball': [74, 102, 12, [70.53, 109.47, 180]],
  'yuxin-petal-dodecahedron': [122, 192, 30, [41.81, 63.43, 116.57, 138.19, 180]],
  'verypuzzle-clover-dodecahedron': [182, 312, 60, [60.96, 149.52]],
  'andromeda-dodecahedron': [302, 492, 60, [61.86, 112.55, 123.73, 174.41]],
  'andromeda-dodecahedron-plus': [362, 552, 60, [61.86, 112.55, 123.73, 174.41]],
  'lanlan-12-axis-dodecahedron': [68, 168, 12, [70.53, 109.47, 180]],
  hanoiminx: [38, 80, 8, [120]],
  'void-hanoiminx': [34, 76, 8, [120]],
  'mf8-constrained-megaminx': [62, 132, 12, [72, 144]],
  'aj-split-megaminx': [112, 202, 36, [72, 144]],
  'mf8-multi-dodecahedron': [184, 324, 18, [72, 144]],
  'mf8-skewby-multi-dodecahedron': [82, 192, 12, [72, 144]],
  // A Megaminx's 62, and for every circle five lens-shaped edges and five corners on each of twelve faces; ShengShou and Calvin's lack the corners.
  'dayan-crazy-megaminx-mercury': [182, 252, 12, [72, 144]],
  'dayan-crazy-megaminx-venus': [182, 252, 12, [72, 144]],
  'dayan-crazy-megaminx-earth': [182, 252, 12, [72, 144]],
  'dayan-crazy-megaminx-mars': [182, 252, 12, [72, 144]],
  'dayan-crazy-megaminx-jupiter': [182, 252, 12, [72, 144]],
  'dayan-crazy-megaminx-saturn': [182, 252, 12, [72, 144]],
  'dayan-crazy-megaminx-uranus': [182, 252, 12, [72, 144]],
  'dayan-crazy-megaminx-neptune': [182, 252, 12, [72, 144]],
  'shengshou-crazy-megaminx': [122, 192, 12, [72, 144]],
  'calvins-crazy-megaminx': [122, 192, 12, [72, 144]],
  'aj-double-crazy-megaminx': [302, 372, 12, [72, 144]],
  'mf8-triple-crazy-megaminx': [422, 492, 12, [72, 144]],
  'mf8-crazy-curvy-megaminx': [182, 252, 12, [72, 144]],
};

describe.each(DODECA_IDS)('%s', (id) => {
  const model = dodecaModel(id);
  const [seen, areas, parts, stops] = FACTS[id];

  it('has the right pieces, turning parts and stops', () => {
    expect(model.pieces.slice(0, model.surface).filter((p) => model.kinds[p.kind].faces.length && !model.kinds[p.kind].pit)).toHaveLength(seen);
    expect(spotsOf(model).flat()).toHaveLength(areas);
    expect(model.grips).toHaveLength(parts);
    const s = DodecaState.solved(model);
    expect(s.isSolved()).toBe(true);
    const angles = s.stops(0, 1).map((t) => deg(t.angle));
    expect(angles).toHaveLength(stops.length);
    angles.forEach((a, i) => expect(a).toBeCloseTo(stops[i], 1));
    // The same the other way round.
    expect(s.stops(0, -1).map((t) => -deg(t.angle)).map((a) => a.toFixed(2)).sort()).toEqual(angles.map((a) => a.toFixed(2)).sort());
  });

  it('scrambles with legal turns only, mixes, and comes back when they are undone', () => {
    const { turns } = generateScramble(model, 11);
    const at = DodecaState.solved(model);
    turns.forEach((t, i) => {
      // What is listed is what is played.
      const r = resolveTurn(at, notate(model, t.label)!);
      if (!r.ok) throw new Error(`move ${i + 1}, ${t.label}: ${r.reason}`);
      expect(Math.abs(Math.sin((r.turn.angle - t.angle) / 2))).toBeLessThan(1e-4);
      expect(at.apply(t).ok).toBe(true);
    });
    expect(at.isSolved()).toBe(false);
    const mix = measure(at);
    expect(mix.together).toBeLessThan(0.35);
    if (model.spec.jumbles) expect(mix.chunk).toBeLessThan(0.7);
    for (const t of [...turns].reverse()) expect(at.apply(invertTurn(t)).ok).toBe(true);
    expect(at.isSolved()).toBe(true);
    expect([...at.orients].every((o, i) => o === 0 || i >= model.surface)).toBe(true);
  });

  it('has algorithms that end in shape with pieces moved', () => {
    for (const list of algorithmsOf(model)) {
      const at = DodecaState.solved(model);
      list.forEach((t) => at.apply(t));
      expect(at.protruding()).toBe(0);
      expect(at.isSolved()).toBe(false);
    }
  });

  it('reads its own example', () => {
    expect(resolveAlgorithm(DodecaState.solved(model), model.spec.example).error).toBeNull();
    expect(resolveAlgorithm(DodecaState.solved(model), 'nonsense').error).not.toBeNull();
  });
});

describe('puzzles with rules of their own', () => {
  it('Constrained Megaminx: a face stops one step either side of home', () => {
    const model = dodecaModel('mf8-constrained-megaminx');
    const at = DodecaState.solved(model);
    expect(at.apply(at.stepTurn(0, 1)).ok).toBe(true);
    expect(at.within(at.stepTurn(0, 1))).toBe(false);
    expect(at.apply(at.stepTurn(0, 1)).ok).toBe(false);
    expect(at.apply(at.stepTurn(0, -2)).ok).toBe(true);
    expect(at.position(0)).toBe(-1);
    expect(resolveAlgorithm(at, "U'").error).toContain('stop');
  });

  it('AJ Split Megaminx: half layers are blocked when solved, and a scramble turns many of them', () => {
    const model = dodecaModel('aj-split-megaminx');
    const at = DodecaState.solved(model);
    const half = model.grips.filter((g) => g.rare);
    expect(half).toHaveLength(24);
    expect(half.some((g) => at.canTurn(g.index))).toBe(false);
    const { turns } = generateScramble(model, 2);
    expect(turns.filter((t) => model.grips[t.grip].rare).length).toBeGreaterThan(8);
  });

  describe('Skewby Multi Dodecahedron', () => {
    const model = dodecaModel('mf8-skewby-multi-dodecahedron');
    const seen = (body: number) => model.pieces.filter((p) => model.kinds[p.kind].body === body && model.kinds[p.kind].faces.length).map((p) => p.id);
    const outer = seen(0);
    const ball = seen(1);
    const taken = (s: DodecaState, id: string) => s.check(model.gripById.get(id)!.index).moving.filter((i) => i < model.surface);
    const count = (s: DodecaState, id: string) => [outer, ball].map((own) => taken(s, id).filter((i) => own.includes(i)).length);

    it('all twelve faces turn half of the outside; the halves with the glued corner take the middle of the ball along', () => {
      const s = DodecaState.solved(model);
      const middle = model.grips.filter((g) => count(s, g.id)[1] > 15).map((g) => g.id);
      // Purple, light blue, orange, green, silver (and yellow) on top: SuperAntonioVivaldi's solve of the real one, part 1, 2:20-3:00.
      expect(middle.sort()).toEqual(['BL', 'D', 'DBL', 'DL', 'F', 'L']);
      for (const g of model.grips) {
        expect(count(s, g.id)).toEqual([16, middle.includes(g.id) ? 35 : 15]);
        expect(s.canTurn(g.index)).toBe(true);
      }
    });

    it('opposite halves turned against each other only turn the puzzle over', () => {
      const after = (text: string) => {
        const at = DodecaState.solved(model);
        resolveAlgorithm(at, text).turns.forEach((t) => at.apply(t));
        return at;
      };
      const s = after("F2 DBL' U D'");
      const t = after("F2 DBL'");
      expect(after("U D'").isSolved()).toBe(true);
      const u = model.gripById.get('U')!;
      const rot = model.table.intern(turnMatrix(u, u.step));
      for (let i = 0; i < model.surface; i++) expect(s.orients[i]).toBe(model.table.compose(rot, t.orients[i]));
    });

    it('a scramble moves the glued block about and parts everything else, and never turns one axis twice in a row', () => {
      const always = new Set([...outer, ...ball]);
      for (let seed = 1; seed <= 12; seed++) {
        const s = DodecaState.solved(model);
        const { turns } = generateScramble(model, seed);
        turns.forEach((t, i) => {
          if (i) expect(Math.abs(dot(model.grips[t.grip].n, model.grips[turns[i - 1].grip].n))).toBeLessThan(0.99);
          s.apply(t);
        });
        expect(new Set(turns.map((t) => t.grip)).size).toBe(12);
        for (const i of always) if (s.orients[i] !== s.orients[model.glued]) always.delete(i);
      }
      // The glued corner with four corners and three edges of the ball.
      expect([...always].filter((i) => outer.includes(i))).toEqual([model.glued]);
      expect([...always].filter((i) => ball.includes(i))).toHaveLength(7);
    });

    it('knows the colour of the centre on every face', () => {
      const s = DodecaState.solved(model);
      expect(s.faceColours()).toEqual(model.spec.colours);
      s.apply(s.stepTurn(model.gripById.get('U')!.index, 1));
      const now = s.faceColours();
      expect(new Set(now).size).toBe(12);
      // U clockwise brings the green centre from F to L.
      expect(now[model.gripById.get('L')!.index]).toBe(model.spec.colours[model.gripById.get('F')!.index]);
      expect(now[model.gripById.get('D')!.index]).toBe(model.spec.colours[model.gripById.get('D')!.index]);
    });
  });

  it('jumbling blocks the turns whose cuts are crossed', () => {
    for (const id of ['mf8-helicopter-dodecahedron', 'verypuzzle-clover-dodecahedron', 'andromeda-dodecahedron'] as const) {
      const at = DodecaState.solved(dodecaModel(id));
      expect(at.apply(at.stops(0, 1)[0]).ok).toBe(true);
      expect(at.freeGrips().length).toBeLessThan(at.model.grips.length);
      expect(at.protruding()).toBeGreaterThan(0);
    }
  });
});
