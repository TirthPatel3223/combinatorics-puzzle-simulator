import { describe, expect, it } from 'vitest';
import { measure } from '../../src/octahedra/mixing';
import { notate, resolveAlgorithm } from '../../src/octahedra/notation';
import { octaModel } from '../../src/octahedra/pieces';
import { defaultScramble, generateScramble } from '../../src/octahedra/scramble';
import type { OctaId } from '../../src/octahedra/specs';
import { OctaState, invertTurn } from '../../src/octahedra/state';
import { polyhedronFromPlanes } from '../../src/puzzle/polyhedron';
import { meshSuite } from './meshSuite';

/** Counted on photos of the real puzzle, or published. */
export interface Expected {
  readonly pieces: number;
  readonly stickers: number;
  readonly grips: number;
  /** Every size of step, in degrees with one decimal: '90.0'. */
  readonly angles: readonly string[];
}
const deg = (a: number) => (a * 180) / Math.PI;

/** What every flat-cut octahedron is tested for; what is special about one goes in its own file. */
export function octaSuite(id: OctaId, want: Expected): void {
  engineSuite(id, want);
  meshSuite(id);
}

export function engineSuite(id: OctaId, want: Expected): void {
  describe(id, () => {
  const model = octaModel(id);
  const jumbles = false;

  it('has the pieces, stickers and turning parts of the real puzzle', () => {
    const { pieces, stickers, grips } = want;
    expect([model.surface, model.stickerCount, model.grips.length, model.group.length]).toEqual([pieces, stickers, grips, 24]);
    // A colour for every face, and the pieces fill the solid exactly.
    expect(model.spec.faces.every((f) => Number.isInteger(f.color))).toBe(true);
    const solid = polyhedronFromPlanes(model.faces)!;
    expect(model.pieces.reduce((s, p) => s + p.atom.volume, 0)).toBeCloseTo(solid.volume, 8);
  });

  it('turns every part from solved, by its real steps, and comes back', () => {
    const angles = new Set<string>();
    for (const g of model.grips) {
      const s = OctaState.solved(model);
      for (let i = 0; i < g.order; i++) {
        const t = s.stepTurn(g.index, 1);
        angles.add(deg(t.angle).toFixed(1));
        expect(s.apply(t).ok, `${g.id} ${i}`).toBe(true);
        expect(s.isShape(), g.id).toBe(true);
        if (i < g.order - 1) expect(s.isSolved(), g.id).toBe(false);
      }
      expect(s.isSolved(), g.id).toBe(true);
    }
    expect([...angles].sort()).toEqual([...want.angles].sort());
  });

  it('stops only at its own steps', () => {
    const s = OctaState.solved(model);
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
        const t = OctaState.solved(model).stepTurn(g.index, k);
        const n = notate(model, t.label)!;
        expect(n.grip, t.label).toBe(g.index);
        expect(OctaState.solved(model).stepTurn(n.grip, n.count).angle).toBeCloseTo(t.angle, 9);
      }
    }
    expect(resolveAlgorithm(OctaState.solved(model), model.spec.example).error).toBeNull();
    expect(resolveAlgorithm(OctaState.solved(model), 'U XYZ').error).toBeTruthy();
  });

  it('scrambles with real, listed moves: repeatable, replayable and undoable', () => {
    for (const seed of [1, 2, 3]) {
      const a = generateScramble(model, seed);
      expect(generateScramble(model, seed).turns).toEqual(a.turns);
      const text = a.turns.map((t) => t.label).join(' ');
      const r = resolveAlgorithm(OctaState.solved(model), text);
      expect(r.error).toBeNull();
      const s = OctaState.solved(model);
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
  });
  });
}
