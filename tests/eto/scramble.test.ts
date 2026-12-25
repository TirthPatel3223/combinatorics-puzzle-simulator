import { describe, expect, it } from 'vitest';
import { measure } from '../../src/eto/mixing';
import { resolveAlgorithm } from '../../src/eto/notation';
import { etoModel } from '../../src/eto/pieces';
import { SCRAMBLE, generateScramble } from '../../src/eto/scramble';
import { EtoScrambler, type ScrambleRequest, type ScrambleWorkerLike } from '../../src/eto/scrambler';
import { EtoState, invertTurn } from '../../src/eto/state';

const model = etoModel();
const SLOW = 120_000;

describe('Edge Turning Octahedron: scramble', () => {
  it('is a list of real moves: repeatable, replayable and undoable', () => {
    for (const seed of [1, 2]) {
      const a = generateScramble(model, seed);
      expect(generateScramble(model, seed).turns).toEqual(a.turns);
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
    for (const seed of [21, 22, 23]) {
      const { state } = generateScramble(model, seed);
      const m = measure(state);
      expect(state.protruding()).toBeGreaterThan(20);
      expect(state.freeGrips().length).toBeGreaterThan(0);
      expect(m.chunk).toBeLessThan(0.6);
      expect(m.together).toBeLessThan(0.15);
    }
  }, SLOW);
});

describe('Edge Turning Octahedron: scrambler', () => {
  class Stand implements ScrambleWorkerLike {
    onmessage: ScrambleWorkerLike['onmessage'] = null;
    onerror: ScrambleWorkerLike['onerror'] = null;
    onmessageerror: ScrambleWorkerLike['onmessageerror'] = null;
    asked: ScrambleRequest[] = [];
    ended = false;
    postMessage(m: ScrambleRequest) { this.asked.push(m); }
    terminate() { this.ended = true; }
    answer(label: string) {
      this.onmessage!({ data: { id: this.asked.at(-1)!.id, turns: [{ grip: 0, angle: 1, label }] } } as MessageEvent);
    }
  }

  it('prepares one ahead and hands it out at once', () => {
    const w = new Stand();
    const s = new EtoScrambler(() => w);
    const got: string[] = [];
    expect(w.asked).toHaveLength(1);
    w.answer('a');
    s.request((t) => got.push(t[0].label));
    expect(got).toEqual(['a']);
    expect(w.asked).toHaveLength(2);
    // Nothing ready yet: the next one is handed over when it comes, unless it was called off.
    s.request((t) => got.push(t[0].label));
    w.answer('b');
    expect(got).toEqual(['a', 'b']);
    s.request((t) => got.push(t[0].label));
    s.cancel();
    w.answer('c');
    expect(got).toEqual(['a', 'b']);
  });

  it('builds the scramble itself when the worker fails or there is none', () => {
    const w = new Stand();
    const lengths: number[] = [];
    const s = new EtoScrambler(() => w);
    s.request((t) => lengths.push(t.length));
    w.onerror!({} as ErrorEvent);
    expect(w.ended).toBe(true);
    new EtoScrambler(() => null).request((t) => lengths.push(t.length));
    expect(lengths).toHaveLength(2);
    for (const n of lengths) expect(n).toBeGreaterThan(100);
  }, SLOW);
});
