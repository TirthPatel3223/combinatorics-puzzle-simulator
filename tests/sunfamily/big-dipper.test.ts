import { describe, expect, it } from 'vitest';
import { dot, normalize } from '../../src/puzzle/vec';
import { measure } from '../../src/sunfamily/mixing';
import { createNotation } from '../../src/sunfamily/notation';
import { SHAPES } from '../../src/sunfamily/pieces';
import { scramble } from '../../src/sunfamily/scramble';
import { BIG_DIPPER } from '../../src/sunfamily/specs/big-dipper';
import { SunState, createModel, invertMove } from '../../src/sunfamily/state';

const model = createModel(BIG_DIPPER);
const names = BIG_DIPPER.faces.map((f) => f.name);
const { parseSequence, formatSequence } = createNotation(names);
const kinds = (pattern: RegExp) => model.pieces.filter((p) => pattern.test(SHAPES[p.shape].kind)).length;
const run = (text: string, state = SunState.solved(model)) => {
  for (const m of parseSequence(text)) expect(state.apply(m), text).not.toBeNull();
  return state;
};

describe('MF8 Big Dipper: the solid', () => {
  it('is a trapezo-rhombic dodecahedron: every face has four neighbours at 60 degrees', () => {
    const normals = BIG_DIPPER.faces.map((f) => normalize(f.normal));
    for (const n of normals) {
      const angles = normals.map((m) => (Math.acos(Math.min(1, dot(n, m))) * 180) / Math.PI);
      expect(angles.filter((a) => Math.abs(a - 60) < 0.1)).toHaveLength(4);
    }
    // the band stands upright, the two caps mirror each other (a half turned by 60 degrees)
    expect(normals.filter((n) => Math.abs(n[1]) < 1e-9)).toHaveLength(6);
    for (const up of normals.filter((n) => n[1] > 0.5))
      expect(normals.some((m) => Math.abs(m[1] + up[1]) < 1e-9 && Math.abs(m[0] - up[0]) < 1e-9)).toBe(true);
  });

  it('has 8 three-face corners and 6 four-face corners', () => {
    expect(model.geometry.corners).toHaveLength(8);
    expect(model.geometry.clusters).toHaveLength(6);
  });

  it('gives the six rhombi opposite three-face corners and the trapezoids adjacent ones', () => {
    // slots of the four neighbours: a rhombus alternates two-slot and three-slot gaps, as does a
    // trapezoid, but only on a rhombus do the two two-slot gaps (three-face corners) face each other
    model.geometry.faces.forEach((face, f) => {
      const slots = face.neighbours.map((n) => n.slot);
      const gaps = slots.map((s, i) => (slots[(i + 1) % 4] - s + 10) % 10);
      const opposite = gaps[0] === gaps[2];
      expect(opposite, names[f]).toBe(/^[UD]/.test(names[f]));
    });
  });

  it('has the pieces of the sun puzzle article', () => {
    expect(kinds(/^centre$/)).toBe(12);
    expect(kinds(/^corner$/)).toBe(32);
    expect(kinds(/^edge$/)).toBe(24);
    expect(kinds(/^kite$/)).toBe(120);
    expect(kinds(/^sliver$/)).toBe(120);
  });

  it('colours each pyramid as on the photos', () => {
    const colour = (faces: string[]) => {
      const c = BIG_DIPPER.clusters.find((k) => faces.every((f) => (k.faces as readonly string[]).includes(f)))!;
      return c.color;
    };
    // The white face F touches two pyramids, both on its long side: red above pink (shop photo).
    expect(colour(['F', 'FR', 'UL'])).toBe('FL');
    expect(colour(['F', 'FR', 'DL'])).toBe('BR');
    // red F-neighbour side: yellow above white
    expect(colour(['FL', 'BL', 'UL'])).toBe('B');
    expect(colour(['FL', 'BL', 'DL'])).toBe('F');
    expect(BIG_DIPPER.clusters.filter((c) => (c.faces as readonly string[]).includes('F'))).toHaveLength(2);
    // no pyramid has the colour of one of its own faces
    for (const c of BIG_DIPPER.clusters) expect(c.faces).not.toContain(c.color);
    expect(new Set(BIG_DIPPER.clusters.map((c) => c.color)).size).toBe(6);
  });
});

describe('MF8 Big Dipper: turns', () => {
  it('turns every face from solved and comes back after ten 36 degree steps', () => {
    names.forEach((_, f) => {
      const state = SunState.solved(model);
      for (let i = 0; i < 10; i++) {
        expect(state.apply({ face: f, k: 1 })).not.toBeNull();
        expect(state.isSolved()).toBe(i === 9);
      }
    });
  });

  it('plays the example algorithms, and the block example ends blocked', () => {
    const [sexy, jumble, block] = BIG_DIPPER.examples.map((e) => e.text);
    const s = run(sexy);
    expect(s.isSolved()).toBe(false);
    for (let i = 0; i < 5; i++) run(sexy, s);
    expect(s.isSolved()).toBe(true);
    expect(run(jumble).isSolved()).toBe(false);
    expect(run(block).freeFaces().length).toBeLessThan(12);
  });

  it('writes and reads names that share a beginning (B, BR, BL)', () => {
    const text = "B BR+ BL' DB3- F2";
    expect(formatSequence(parseSequence(text))).toBe(text);
  });

  it('scrambles so that nothing stays glued and no face stays calm', () => {
    for (const seed of [1, 2, 3]) {
      const state = SunState.solved(model);
      for (const step of scramble(model, seed)) state.carry(step.move, step.moving);
      const m = measure(state);
      expect(m.largestBlock).toBeLessThan(0.12);
      expect(m.calmestFace).toBeGreaterThanOrEqual(10);
      expect(m.together['corner-edge']).toBeLessThan(0.1);
      expect(m.together['corner-corner']).toBeLessThan(0.1);
      expect(m.together['edge-kite']).toBeLessThan(0.7);
    }
  });

  it('scrambles with real moves that undo to solved', () => {
    const steps = scramble(model, 7);
    expect(steps.length).toBeGreaterThan(100);
    const state = SunState.solved(model);
    for (const s of steps) expect(state.apply(s.move)).not.toBeNull();
    expect(state.isSolved()).toBe(false);
    for (const s of [...steps].reverse()) expect(state.apply(invertMove(s.move))).not.toBeNull();
    expect(state.isSolved()).toBe(true);
    expect(state.inShape()).toBe(true);
  });
});
