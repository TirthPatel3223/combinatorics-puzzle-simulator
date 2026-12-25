import { describe, expect, it } from 'vitest';
import { measure } from '../../src/gem/mixing';
import { notate, resolveAlgorithm } from '../../src/gem/notation';
import { gemModel } from '../../src/gem/pieces';
import { defaultScramble, generateScramble } from '../../src/gem/scramble';
import { GEM_IDS, GEM_SPECS, type GemId } from '../../src/gem/specs';
import { GemState, invertTurn } from '../../src/gem/state';
import { polyhedronFromPlanes } from '../../src/puzzle/polyhedron';

/** Pieces and stickers, from the museum, shops or counted on photos (docs/dayan-gem-cubes.md), and the grips. */
const COUNTS: Record<GemId, readonly [pieces: number, stickers: number, grips: number, rotations: number]> = {
  'dayan-gem-1': [36, 72, 12, 24],
  'dayan-gem-2': [66, 126, 18, 24],
  'dayan-gem-3': [68, 128, 14, 24],
  'dayan-gem-4': [80, 128, 16, 24],
  'dayan-gem-5': [32, 56, 12, 24],
  'dayan-gem-6': [194, 390, 15, 24],
  'dayan-gem-7': [92, 180, 18, 24],
  'dayan-gem-8': [38, 68, 12, 12],
  'dayan-gem-9': [122, 206, 18, 24],
  'dayan-gem-10': [36, 72, 18, 24],
};
const JUMBLERS: readonly GemId[] = ['dayan-gem-1', 'dayan-gem-2', 'dayan-gem-7', 'dayan-gem-10'];
const deg = (a: number) => (a * 180) / Math.PI;

describe.each(GEM_IDS)('%s', (id) => {
  const model = gemModel(id);
  const jumbles = JUMBLERS.includes(id);

  it('has the pieces, stickers and turning parts of the real puzzle', () => {
    const [pieces, stickers, grips, rotations] = COUNTS[id];
    expect([model.surface, model.stickerCount, model.grips.length, model.group.length]).toEqual([pieces, stickers, grips, rotations]);
    // A colour for every face, and the pieces fill the solid exactly.
    expect(model.spec.faces.every((f) => Number.isInteger(f.color))).toBe(true);
    const solid = polyhedronFromPlanes(model.faces)!;
    expect(model.pieces.reduce((s, p) => s + p.atom.volume, 0)).toBeCloseTo(solid.volume, 8);
  });

  it('turns every part from solved, by its real steps, and comes back', () => {
    const angles = new Set<string>();
    for (const g of model.grips) {
      const s = GemState.solved(model);
      for (let i = 0; i < g.order; i++) {
        const t = s.stepTurn(g.index, 1);
        angles.add(deg(t.angle).toFixed(1));
        expect(s.apply(t).ok, `${g.id} ${i}`).toBe(true);
        expect(s.isShape(), g.id).toBe(true);
        if (i < g.order - 1) expect(s.isSolved(), g.id).toBe(false);
      }
      expect(s.isSolved(), g.id).toBe(true);
    }
    const want: Partial<Record<GemId, string[]>> = {
      'dayan-gem-1': ['180.0'], 'dayan-gem-9': ['180.0'], 'dayan-gem-3': ['90.0', '120.0'], 'dayan-gem-6': ['45.0', '90.0'],
      'dayan-gem-4': ['120.0'], 'dayan-gem-5': ['120.0'], 'dayan-gem-8': ['120.0'],
    };
    expect([...angles].sort()).toEqual([...(want[id] ?? ['180.0', '90.0'])].sort());
  });

  it('stops part way only on the jumbling puzzles, where cuts line up', () => {
    const s = GemState.solved(model);
    for (const g of model.grips) {
      const stops = s.stops(g.index, 1).map((x) => +deg(x.angle).toFixed(2));
      if (!g.jumbles) {
        expect(stops.every((a) => Math.abs(a / deg(g.step) - Math.round(a / deg(g.step))) < 1e-6), g.id).toBe(true);
        continue;
      }
      expect(stops, g.id).toEqual([70.53, 109.47, 180]);
      expect(s.stops(g.index, -1).map((x) => +deg(x.angle).toFixed(2))).toEqual(stops);
    }
    expect(model.grips.some((g) => g.jumbles)).toBe(jumbles);
  });

  it('reads its own notation', () => {
    for (const g of model.grips) {
      for (let k = 1; k < g.order; k++) {
        const t = GemState.solved(model).stepTurn(g.index, k);
        const n = notate(model, t.label)!;
        expect(n.grip, t.label).toBe(g.index);
        expect(GemState.solved(model).stepTurn(n.grip, n.count).angle).toBeCloseTo(t.angle, 9);
      }
    }
    expect(resolveAlgorithm(GemState.solved(model), model.spec.example).error).toBeNull();
    expect(resolveAlgorithm(GemState.solved(model), 'U XYZ').error).toBeTruthy();
  });

  it('scrambles with real, listed moves: repeatable, replayable and undoable', () => {
    for (const seed of [1, 2, 3]) {
      const a = generateScramble(model, seed);
      expect(generateScramble(model, seed).turns).toEqual(a.turns);
      const text = a.turns.map((t) => t.label).join(' ');
      const r = resolveAlgorithm(GemState.solved(model), text);
      expect(r.error).toBeNull();
      const s = GemState.solved(model);
      for (const t of r.turns) expect(s.apply(t).ok).toBe(true);
      expect([...s.orients]).toEqual([...a.state.orients]);
      expect(s.isShape()).toBe(!jumbles);
      for (const t of [...a.turns].reverse()) expect(s.apply(invertTurn(t)).ok).toBe(true);
      expect(s.orients.every((o) => o === 0)).toBe(true);
    }
  });

  it('scrambles leave little in place', () => {
    const runs = Array.from({ length: 8 }, (_, i) => measure(generateScramble(model, 100 + i, defaultScramble(model)).state));
    const mean = (f: (m: (typeof runs)[number]) => number) => runs.reduce((s, m) => s + f(m), 0) / runs.length;
    expect(mean((m) => m.together)).toBeLessThan(0.15);
    for (const kind of runs[0].byKind.keys()) {
      const [kept, of] = runs.reduce(([a, b], m) => [a + m.byKind.get(kind)![0], b + m.byKind.get(kind)![1]], [0, 0]);
      expect(kept / of, kind).toBeLessThan(0.25);
    }
    if (jumbles) expect(mean((m) => m.chunk)).toBeLessThan(0.55);
  });
});

describe('DaYan Gem Cubes', () => {
  it('blocks edges that a jumbled piece lies across, and frees them again', () => {
    const model = gemModel('dayan-gem-1');
    const s = GemState.solved(model);
    s.apply(s.stops(model.gripById.get('UL')!.index, -1)[0].turn);
    expect(s.freeGrips()).toHaveLength(10);
    expect(s.isShape()).toBe(false);
    const held = model.grips.find((g) => !s.canTurn(g.index))!;
    const before = [...s.orients];
    expect(s.apply(s.stepTurn(held.index, 1)).ok).toBe(false);
    expect([...s.orients]).toEqual(before);
  });

  it('gives Gem VI wheels that fit in all eight positions: the layers turn after any of them', () => {
    const model = gemModel('dayan-gem-6');
    const s = GemState.solved(model);
    for (const word of ['U', 'F3', "R'", 'B', 'L', 'D3']) s.apply(resolveAlgorithm(s, word).turns[0]);
    expect(s.freeGrips()).toHaveLength(model.grips.length);
  });

  it('gives Gem 10 the outside of Gem I, with six more axes', () => {
    const [one, ten] = [gemModel('dayan-gem-1'), gemModel('dayan-gem-10')];
    const outline = (m: typeof one) => m.pieces.slice(0, m.surface).flatMap((p) => p.stickers.map((s) => s.verts.map((v) => v.map((x) => x.toFixed(4)).join()).sort().join('|'))).sort();
    expect(outline(ten)).toEqual(outline(one));
    expect(ten.grips.map((g) => g.id)).toEqual(['U', 'D', 'F', 'B', 'R', 'L', ...one.grips.map((g) => g.id)]);
  });

  it('keeps every sticker colour of a face apart from its neighbours', () => {
    for (const id of GEM_IDS) {
      const { faces } = gemModel(id).spec;
      expect(new Set(faces.map((f) => f.key)).size).toBe(faces.length);
      const solid = polyhedronFromPlanes(gemModel(id).faces)!;
      for (const [i, a] of solid.faces.entries()) {
        for (const b of solid.faces.slice(i + 1)) {
          if (a.verts.filter((v) => b.verts.includes(v)).length < 2) continue;
          const colour = (f: typeof a) => GEM_SPECS[id].faces[gemModel(id).faces.findIndex((p) => p.n.every((x, k) => Math.abs(x - f.plane.n[k]) < 1e-6))];
          expect(colour(a).color, `${id} ${colour(a).key}-${colour(b).key}`).not.toBe(colour(b).color);
        }
      }
    }
  });
});
