import { describe, expect, it } from 'vitest';
import { calmestSide, measure } from '../../src/eto/mixing';
import { resolveAlgorithm } from '../../src/eto/notation';
import { etoModel } from '../../src/eto/pieces';
import { type EtoScramble, SCRAMBLE, generateScramble } from '../../src/eto/scramble';
import { EtoState, invertTurn } from '../../src/eto/state';

const model = etoModel();
const SLOW = 120_000;
/** Building one takes a second or more, so the tests share them. */
const made = new Map<number, EtoScramble>();
const scramble = (seed: number): EtoScramble => {
  if (!made.has(seed)) made.set(seed, generateScramble(model, seed));
  return made.get(seed)!;
};

describe('Edge Turning Octahedron: scramble', () => {
  it('is a list of real moves: repeatable, replayable and undoable', () => {
    for (const seed of [1, 2]) {
      const a = scramble(seed);
      if (seed === 1) expect(generateScramble(model, seed).turns).toEqual(a.turns);
      const r = resolveAlgorithm(EtoState.solved(model), a.turns.map((t) => t.label).join(' '));
      expect(r.error).toBeNull();
      const s = EtoState.solved(model);
      for (const t of r.turns) {
        expect(s.allows(t)).toBe(true);
        s.apply(t);
      }
      expect([...s.orients]).toEqual([...a.state.orients]);
      for (const t of [...a.turns].reverse()) s.apply(invertTurn(t));
      expect(s.orients.every((o) => o === 0)).toBe(true);
    }
  }, SLOW);

  it('is whole before the jumbling walk, and mixes every kind of piece and pair', () => {
    const runs = Array.from({ length: 12 }, (_, i) => generateScramble(model, 100 + i, { ...SCRAMBLE, jumble: 0 }).state);
    for (const s of runs) expect(s.isShape()).toBe(true);
    const home = new Map<string, [number, number]>();
    for (const s of runs) for (const p of model.pieces.slice(0, model.surface)) {
      const row = home.get(p.kind) ?? [0, 0];
      home.set(p.kind, [row[0] + (s.orients[p.id] === 0 ? 1 : 0), row[1] + 1]);
    }
    for (const [kind, [stay, of]] of home) expect(stay / of, kind).toBeLessThan(0.3);
    const mixed = runs.map(measure);
    for (const kind of mixed[0].byKind.keys()) {
      const [kept, of] = mixed.reduce(([a, b], m) => [a + m.byKind.get(kind)![0], b + m.byKind.get(kind)![1]], [0, 0]);
      expect(kept / of, kind).toBeLessThan(0.1);
    }
    expect(mixed.reduce((a, m) => a + m.calmestFace, 0) / mixed.length).toBeLessThan(0.45);
  }, SLOW);

  it('ends jumbled, with small pieces and something left to turn', () => {
    for (const seed of [1, 2, 3]) {
      const { state } = scramble(seed);
      const m = measure(state);
      expect(state.protruding()).toBeGreaterThan(20);
      expect(state.freeGrips().length).toBeGreaterThan(0);
      expect(m.chunk).toBeLessThan(0.6);
      expect(m.together).toBeLessThan(0.15);
    }
  }, SLOW);

  it('leaves no side of the octahedron in shape', () => {
    // Small chunks do not rule it out: chosen by those alone, these seeds left a side with 8 to 23 % out of shape.
    expect(calmestSide(EtoState.solved(model))).toBe(0);
    for (const seed of [9001, 9005, 9014]) expect(calmestSide(scramble(seed).state), `seed ${seed}`).toBeGreaterThan(0.3);
  }, SLOW);
});
