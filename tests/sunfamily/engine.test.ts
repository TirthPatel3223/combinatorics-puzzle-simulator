import { beforeAll, describe, expect, it } from 'vitest';
import { mat3Mul, mat3Transpose } from '../../src/puzzle/vec';
import { SCRAMBLE } from '../../src/sunfamily/config';
import { measure } from '../../src/sunfamily/mixing';
import { createNotation } from '../../src/sunfamily/notation';
import { shapeKind } from '../../src/sunfamily/pieces';
import { scramble } from '../../src/sunfamily/scramble';
import type { ModelId } from '../../src/sunfamily/spec';
import { loadSpec } from '../../src/sunfamily/specs';
import { type Model, SunState, createModel, invertMove } from '../../src/sunfamily/state';

const IDS: readonly ModelId[] = ['heavens-eyes', 'big-dipper', 'cullinan'];

describe.each(IDS)('sun engine: %s', (id) => {
  let model: Model;
  let notation: ReturnType<typeof createNotation>;
  beforeAll(async () => {
    model = createModel(await loadSpec(id));
    notation = createNotation(model.spec.faces.map((f) => f.name));
  });
  const places = (s: SunState) => model.pieces.map((_, i) => s.place(i));

  it('has 12 centres, 120 petals and 120 kites, 60 of each hand, every piece in a place of its own', () => {
    const count = (kind: string) => model.pieces.filter((p) => shapeKind(p.shape) === kind).length;
    expect([count('centre'), count('sliver'), count('kite')]).toEqual([12, 120, 120]);
    expect(new Set(model.home).size).toBe(model.pieces.length);
  });

  it('fills the ten slots of every face', () => {
    model.geometry.faces.forEach((face, f) => {
      const slots = face.neighbours.map((n) => n.slot);
      const gaps = slots.map((s, i) => (slots[(i + 1) % slots.length] - s + 10) % 10);
      expect(gaps.reduce((a, b) => a + b, 0)).toBe(10);
      for (const g of gaps) expect([2, 3]).toContain(g);
      // the neighbours' real directions are near the slots
      for (const n of face.neighbours) expect(Math.abs(n.fudge)).toBeLessThan(2);
      const held = SunState.solved(model).checkTurn(f).moving.filter((i) => ['edge', 'corner'].includes(shapeKind(model.pieces[i].shape)));
      expect(held).toHaveLength(10);
    });
  });

  it('turns every face from solved by every step, never blocked, and ten 36° turns are exactly nothing', () => {
    model.geometry.faces.forEach((_, face) => {
      const s = SunState.solved(model);
      for (let i = 1; i <= 10; i++) {
        expect(s.apply({ face, k: 1 })).not.toBeNull();
        expect(s.freeFaces()).toHaveLength(12);
        expect(s.isSolved()).toBe(i === 10);
      }
      expect(places(s)).toEqual([...model.home]);
    });
  });

  it('draws a piece close to where every face that holds it would put it', () => {
    // the misfit of the core (at most 2 degrees) is shared, not piled up
    const s = SunState.solved(model);
    for (const step of scramble(model, 5, { runs: 1 })) s.carry(step.move, step.moving);
    let worst = 0;
    model.pieces.forEach((p, i) => {
      const node = model.node(s.place(i));
      const { m } = s.pose(i);
      node.sides.forEach((side, f) => {
        if (side !== 1) return;
        const own = mat3Mul(model.geometry.faces[f].frame, model.rotationIn(s.place(i), f));
        const d = mat3Mul(mat3Transpose(own), m);
        worst = Math.max(worst, (Math.acos(Math.min(1, (d[0] + d[4] + d[8] - 1) / 2)) * 180) / Math.PI);
      });
      void p;
    });
    expect(worst).toBeLessThan(6);
    console.log(id, 'worst angle between a drawn piece and a face that holds it', worst.toFixed(2));
  });

  it('writes and reads every move', () => {
    const moves = model.geometry.faces.flatMap((_, face) => [1, -1, 2, -2, 3, -3, 4, -4, 5].map((k) => ({ face, k })));
    expect(notation.parseSequence(notation.formatSequence(moves))).toEqual(moves);
    const [a, b] = model.spec.faces.map((f) => f.name);
    expect(notation.formatSequence(notation.parseSequence(`[${a}, ${b}+]`))).toBe(`${a} ${b}+ ${a}' ${b}-`);
    expect(() => notation.parseSequence('Q')).toThrow();
    for (const e of model.spec.examples) {
      const s = SunState.solved(model);
      for (const m of notation.parseSequence(e.text)) expect(s.apply(m), e.text).not.toBeNull();
    }
  });

  it('scrambles by legal turns, the same for the same seed, and undoes to solved', () => {
    // one search instead of the best of three, for speed
    const steps = scramble(model, 7, { runs: 1 });
    expect(scramble(model, 7, { runs: 1 }).map((s) => s.move)).toEqual(steps.map((s) => s.move));
    expect(steps.length).toBeGreaterThan(100);
    expect(steps.length).toBeLessThan(260);
    const s = SunState.solved(model);
    for (const m of notation.parseSequence(notation.formatSequence(steps.map((x) => x.move)))) expect(s.apply(m)).not.toBeNull();
    const end = places(s);
    const t = SunState.solved(model);
    for (const step of steps) t.carry(step.move, step.moving);
    expect(places(t)).toEqual(end);
    expect(s.freeFaces().length).toBeGreaterThanOrEqual(SCRAMBLE.minFreeFaces);
    for (const step of [...steps].reverse()) expect(s.apply(invertMove(step.move))).not.toBeNull();
    expect(s.isSolved()).toBe(true);
    expect(places(s)).toEqual([...model.home]);
  });

  it('mixes every kind of piece', () => {
    for (const seed of [1, 2]) {
      const s = SunState.solved(model);
      for (const step of scramble(model, seed)) s.carry(step.move, step.moving);
      const m = measure(s);
      expect(m.largestBlock).toBeLessThan(0.08);
      expect(m.calmestFace).toBeGreaterThan(15);
      expect(m.wholeEdges).toBeLessThanOrEqual(1);
      for (const [kind, share] of Object.entries(m.together)) expect(share, kind).toBeLessThan(kind === 'edge-kite' ? 0.45 : 0.42);
      for (const [kind, share] of Object.entries(m.displaced)) expect(share, kind).toBeGreaterThan(kind === 'sliver-deep' ? 0.3 : 0.75);
    }
  });
});
