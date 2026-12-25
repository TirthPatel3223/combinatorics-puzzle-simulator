import { describe, expect, it } from 'vitest';
import { hexagramMixing } from '../../tools/octahedra/hexagram-measure';
import { measure, neighbours, pieceKinds } from '../../src/octahedra/mixing';
import { resolveAlgorithm } from '../../src/octahedra/notation';
import { octaModel } from '../../src/octahedra/pieces';
import { generateScramble } from '../../src/octahedra/scramble';
import { OctaState, turnMatrix } from '../../src/octahedra/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { polygonArea } from '../../src/puzzle/polyhedron';
import { cross, dot, mat3Vec } from '../../src/puzzle/vec';
import { octaSuite } from './suite';

octaSuite('limcube-hexagram-octahedron', { pieces: 86, stickers: 128, grips: 17, angles: ['90.0', '120.0'] });

describe('limcube-hexagram-octahedron as the real puzzle', () => {
  const model = octaModel('limcube-hexagram-octahedron');
  const outside = model.pieces.slice(0, model.surface);
  const after = (text: string): OctaState => {
    const s = OctaState.solved(model);
    const r = resolveAlgorithm(s, text);
    expect(r.error, text).toBeNull();
    for (const t of r.turns) s.apply(t);
    return s;
  };
  const sameUpToWhole = (a: OctaState, b: OctaState, whole: ReturnType<typeof turnMatrix>) => {
    const w = model.table.intern(whole);
    return outside.every((_, i) => a.orients[i] === model.table.compose(w, b.orients[i]));
  };

  it('has the five kinds of piece: corners, face centres, wings and two sets of small triangles', () => {
    const kinds = pieceKinds(model);
    const rows = [...new Set(kinds)].map((k) => `${kinds.filter((x) => x === k).length}x${outside[kinds.indexOf(k)].stickers.length}`);
    expect(rows.sort()).toEqual(['24x1', '24x1', '24x2', '6x4', '8x1']);
  });

  it('draws a regular hexagram on every face: 16 stickers, six equal small triangles', () => {
    for (let f = 0; f < 8; f++) {
      const on = outside.flatMap((p) => p.stickers.filter((s) => s.face === f));
      expect(on.length).toBe(16);
      const triangles = on.filter((s) => s.verts.length === 3).map((s) => polygonArea(s.verts, s.normal));
      expect(triangles.length).toBe(6);
      for (const a of triangles) expect(a).toBeCloseTo(triangles[0], 9);
      expect(on.filter((s) => s.verts.length === 6).length).toBe(1);
    }
  });

  it('has the colours of the real puzzle, the same way round', () => {
    const colour = (key: string) => model.spec.faces.find((f) => f.key === key)!.color;
    const hex = (key: string) => model.spec.faces.find((f) => f.key === key)!;
    // White's neighbours, clockwise seen from outside white, are blue, orange, purple: each next one is a
    // clockwise third of a turn on from the last.
    const white = model.gripById.get('UFR')!.normal;
    const next = turnMatrix(model.gripById.get('UFR')!, (2 * Math.PI) / 3);
    for (const [from, to] of [['UBR', 'DFR'], ['DFR', 'UFL'], ['UFL', 'UBR']]) {
      const moved = mat3Vec(next, hex(from).n);
      expect(dot(moved, hex(to).n), `${from} ${to}`).toBeCloseTo(3, 9);
      expect(dot(cross(hex(from).n, hex(to).n), white)).not.toBe(0);
    }
    expect([colour('UFR'), colour('UBR'), colour('DFR'), colour('UFL')]).toEqual([0xf4f4f1, 0x2a59c4, 0xf7731a, 0x7c5cc4]);
    expect([colour('DBL'), colour('DFL'), colour('UBL'), colour('DBR')]).toEqual([0xf9cf2c, 0x25a05a, 0xc81a18, 0xea8ac4]);
  });

  it('is doctrinaire: every turn carries the set of cuts onto itself, so nothing can ever block', () => {
    for (const g of model.grips) {
      const m = turnMatrix(g, g.step);
      for (const p of model.planes) {
        const n = mat3Vec(m, p.n);
        const hit = model.planes.some((q) => (Math.abs(q.d - p.d) < 1e-9 && dot(q.n, n) > 1 - 1e-9) || (Math.abs(q.d + p.d) < 1e-9 && dot(q.n, n) < -1 + 1e-9));
        expect(hit, `${g.id}`).toBe(true);
      }
    }
    const rng = mulberry32(5);
    for (let walk = 0; walk < 20; walk++) {
      const s = OctaState.solved(model);
      for (let i = 0; i < 80; i++) {
        const g = model.grips[Math.floor(rng() * model.grips.length)];
        expect(s.apply(s.stepTurn(g.index, 1 + Math.floor(rng() * (g.order - 1)))).ok).toBe(true);
        expect(s.freeGrips().length).toBe(model.grips.length);
      }
      expect(s.isShape()).toBe(true);
    }
  });

  it('turns opposite halves into each other, apart from a turn of the whole puzzle', () => {
    for (const [a, b] of [['UFR', 'DBL'], ['UBL', 'DFR'], ['DBR', 'UFL'], ['DFL', 'UBR']]) {
      const g = model.gripById.get(a)!;
      expect(sameUpToWhole(after(a), after(b), turnMatrix(g, g.step)), a).toBe(true);
      expect(after(a).isSolved()).toBe(false);
      // One half each way is the whole puzzle turned over: still solved.
      const over = after(`${a} ${b}'`);
      expect(over.orients.every((o) => o === 0)).toBe(false);
      expect(over.isSolved(), `${a} ${b}'`).toBe(true);
    }
  });

  it('knows the other whole-puzzle turns are solved too', () => {
    expect(after("U 2U D'").isSolved()).toBe(true);
    expect(after("R 2R L'").isSolved()).toBe(true);
    expect(after('U 2U').isSolved()).toBe(false);
  });

  it('offers corners in one click mode and halves in the other', () => {
    const [corners, halves] = model.spec.modes;
    expect(corners.offers).toEqual(['U', 'D', 'F', 'B', 'R', 'L']);
    expect(halves.offers!.length).toBe(8);
    for (const id of [...corners.offers!, ...halves.offers!]) expect(model.gripById.has(id), id).toBe(true);
  });

  it('never turns the same axis twice running, so no scramble move is wasted on an opposite half', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { turns } = generateScramble(model, seed);
      expect(turns.length).toBe(model.spec.turns);
      for (let i = 1; i < turns.length; i++) {
        const c = dot(model.grips[turns[i].grip].normal, model.grips[turns[i - 1].grip].normal);
        expect(Math.abs(c), `${turns[i - 1].label} ${turns[i].label}`).toBeLessThan(1 - 1e-6);
      }
    }
  });

  // A 300-turn scramble stands for chance. Under the best turn of the whole puzzle that is about 0.54 of the
  // 6 corners and 0.42 of the 8 face centres in place (there are few of them) and 0.14 of each 24-piece kind.
  it('mixes every kind of piece and every kind of neighbouring pair as far as a far longer scramble does', () => {
    const average = (turns?: number) => {
      const out: Record<string, number> = {};
      for (let i = 0; i < 150; i++) {
        const options = turns ? { turns, combos: 0, jumble: 0 } : undefined;
        const { state } = generateScramble(model, 500 + i, options);
        const add = (k: string, v: number) => (out[k] = (out[k] ?? 0) + v / 150);
        const m = hexagramMixing(state);
        for (const [k, v] of Object.entries(m.home)) add(`home ${k}`, v);
        for (const [k, v] of Object.entries(m.colour)) add(`colour ${k}`, v);
        for (const [k, [kept, of]] of measure(state).byKind) add(`pair ${k}`, kept / of);
      }
      return out;
    };
    const real = average();
    const long = average(300);
    const pairs = new Set(neighbours(model).map((p) => p.kind)).size;
    expect(Object.keys(real).length).toBe(2 * 5 + pairs);
    for (const [k, v] of Object.entries(real)) {
      expect(v - long[k], k).toBeLessThan(0.035);
      if (k.startsWith('pair')) expect(v, k).toBeLessThan(0.07);
    }
  });
});
