import { describe, expect, it } from 'vitest';
import { getMixupSpec, MIXUP_CATALOG, type MixupId } from '../../src/mixup/catalog';
import { C1_LIM4, C2_LIM4, C3_LIM4, T_LIM4 } from '../../src/mixup/config';
import { FACES, type SliceId } from '../../src/mixup/geometry';
import { mixing, neighboursOf } from '../../src/mixup/mixing';
import { formatMoves, invertMoves, parseMoves } from '../../src/mixup/notation';
import { rotateVec3 } from '../../src/mixup/orient';
import { scrambleMixup } from '../../src/mixup/scramble';
import { SlabTables } from '../../src/mixup/slabTables';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

const MASTERS = MIXUP_CATALOG.filter((s) => s.family === 'limcube-master');
const id = (n: string) => `limcube-master-mixup-${n}` as MixupId;
const solved = (n: string) => MixupState.solved(getMixupSpec(id(n)));
const count = (s: MixupState, kind: string) => s.pieces.filter((p) => p.kind === kind).length;

describe('LimCube Master Mixups', () => {
  it('has the pieces the photos and the museum list', () => {
    // corners, centres, edges, wings, inner edges, stickers on a face
    const want = { '0': [8, 6, 12, 24, 24, 17], i: [8, 24, 24, 48, 96, 40], ii: [8, 6, 24, 48, 96, 37], iii: [8, 24, 24, 48, 48, 32], vii: [8, 6, 24, 48, 48, 29] };
    for (const [n, w] of Object.entries(want)) {
      const s = solved(n);
      expect(['corner', 'center', 'edge', 'strip30-inner', 'strip30-med'].map((k) => count(s, k)), n).toEqual(w.slice(0, 5));
      for (const f of ['U', 'D', 'F', 'B', 'L', 'R']) expect(s.pieces.flatMap((p) => p.stickers).filter((x) => x.face === f).length, `${n} ${f}`).toBe(w[5]);
    }
    // The museum: III has 48 pieces fewer than I, VII 66 fewer than I and 18 fewer than III.
    expect(solved('i').pieces.length - solved('iii').pieces.length).toBe(48);
    expect(solved('i').pieces.length - solved('vii').pieces.length).toBe(66);
  });

  it('cuts every face at T, C1, C2 and C3 and nowhere else', () => {
    for (const spec of MASTERS) {
      const seen = new Set<number>();
      let area = 0;
      for (const p of MixupState.solved(spec).pieces) {
        if (!p.stickers.some((x) => x.face === 'U')) continue;
        const top = p.poly.vertices.filter((v) => v[1] > 1 - 1e-9);
        const [x, z] = [0, 2].map((a) => [Math.min(...top.map((v) => v[a])), Math.max(...top.map((v) => v[a]))]);
        for (const c of [...x, ...z]) seen.add(Math.round(Math.abs(c) * 1e6) / 1e6);
        area += (x[1] - x[0]) * (z[1] - z[0]);
      }
      const middle = spec.layers[0] === 4 ? [0] : [];
      const c2 = ['i', 'ii'].some((n) => spec.id === id(n)) ? [C2_LIM4] : [];
      expect([...seen].sort((a, b) => a - b), spec.id).toEqual([...middle, T_LIM4, C1_LIM4, ...c2, C3_LIM4, 1].map((c) => Math.round(c * 1e6) / 1e6));
      expect(area, spec.id).toBeCloseTo(4, 9);
    }
  });

  it('never locks an outer or a whole middle layer, and locks the halves as the real puzzles do', () => {
    const outer: SliceId[] = ['U', 'D', 'F', 'B', 'L', 'R', 'M', 'E', 'S'];
    expect(solved('0').legalSlices()).toHaveLength(9);
    expect(solved('i').legalSlices()).toHaveLength(21);
    expect(solved('ii').legalSlices().map((s) => s.id).sort()).toEqual([...outer].sort());
    expect(solved('iii').legalSlices()).toHaveLength(21);
    expect(solved('vii').legalSlices().map((s) => s.id).sort()).toEqual([...outer].sort());
    for (const spec of MASTERS) {
      const s = MixupState.solved(spec);
      const rng = mulberry32(11);
      for (let i = 0; i < 150; i++) {
        const free = s.legalSlices();
        for (const o of outer) expect(free.some((f) => f.id === o), `${spec.id} ${o}`).toBe(true);
        if (spec.id === id('i')) expect(free).toHaveLength(21);
        const t = free[Math.floor(rng() * free.length)];
        s.turn(t.id, 1 + Math.floor(rng() * (t.stepOrder - 1)));
      }
    }
  });

  it('opens a middle plane with two turns on II and four on VII', () => {
    for (const [n, unlock] of [['ii', 'M E'], ['vii', 'M E3 S3 M3']] as const) {
      const s = solved(n);
      const clear = () => ['Eu', 'Mr', 'Sf'].filter((x) => s.checkTurn(x as SliceId, 1).ok).length;
      expect(clear()).toBe(0);
      const word = parseMoves(unlock, s.sliceMap);
      word.forEach((m, i) => {
        expect(clear(), `${n} before turn ${i + 1}`).toBe(0);
        s.turn(m.slice, m.steps);
      });
      expect(clear(), n).toBe(1);
    }
  });

  it('plays the published edge cycle (u+ R2 u- L2) x 2 and comes back to a cube', () => {
    const s = solved('i');
    for (const m of parseMoves("Eu R2 Eu' L2 Eu R2 Eu' L2", s.sliceMap)) s.turn(m.slice, m.steps);
    const moved = s.pieces.filter((_, i) => s.getOrientationIndex(i) !== 0);
    expect(moved.length).toBeGreaterThan(0);
    expect(moved.every((p) => p.kind === 'edge' || p.kind === 'strip30-inner')).toBe(true);
  });

  it('the search tables turn and lock exactly as the engine', () => {
    for (const spec of [...MASTERS, getMixupSpec('son-mum-hybrid')]) {
      const s = MixupState.solved(spec);
      const t = new SlabTables(s);
      let p = t.home(s);
      const rng = mulberry32(5);
      for (let i = 0; i < 250; i++) {
        const k = Math.floor(rng() * t.slices.length);
        const steps = 1 + Math.floor(rng() * (t.slices[k].stepOrder - 1));
        const { ok } = s.checkTurn(t.slices[k].id, steps);
        expect(t.free(p, k), `${spec.id} ${i}`).toBe(ok);
        if (!ok) continue;
        s.turn(t.slices[k].id, steps);
        p = t.turn(p, k, steps);
      }
    }
  });

  it('scrambles part the neighbours, also those that plain turns never part', () => {
    // Most neighbours joined over all, and across a middle plane; a random walk leaves up to 0.34 and 1.
    const most: Record<string, readonly [number, number]> = { '0': [0.04, 0], i: [0.04, 0.05], ii: [0.05, 0.08], iii: [0.05, 0.08], vii: [0.06, 0.2] };
    for (const [n, [all, middle]] of Object.entries(most)) {
      for (const seed of [3, 41]) {
        const s = solved(n);
        const moves = scrambleMixup(s, undefined, seed);
        const m = mixing(s);
        expect(m.joined, `${n} ${seed} joined`).toBeLessThanOrEqual(all);
        expect(m.joinedMiddle, `${n} ${seed} middle`).toBeLessThanOrEqual(middle);
        expect(m.chunk, `${n} ${seed} chunk`).toBeLessThan(0.35);
        expect(m.calmestFace, `${n} ${seed} calmest face`).toBeLessThan(0.36);
        expect(moves.length).toBeLessThanOrEqual(160);
        // The list is the scramble: typed in turn by turn it gives the same position, and backwards it solves it.
        const again = solved(n);
        for (const x of parseMoves(formatMoves(moves, again.sliceMap), again.sliceMap)) again.turn(x.slice, x.steps);
        expect(again.pieces.every((_, i) => again.getPieceMatrix(i).every((v, k) => Math.abs(v - s.getPieceMatrix(i)[k]) < 1e-6))).toBe(true);
        for (const x of invertMoves(moves)) s.turn(x.slice, x.steps);
        expect(s.isSolved().solved).toBe(true);
      }
    }
  }, 120_000);
});

describe('LimCube 3x3 Mixup Ultimate', () => {
  const spec = getMixupSpec('limcube-3x3-mixup-ultimate');
  const fresh = () => MixupState.solved(spec);
  /** The kinds of the pieces that are not in their place. */
  const movedKinds = (s: MixupState) => [...new Set(s.pieces.filter((_, i) => s.getOrientationIndex(i) !== 0).map((p) => p.kind))].sort();
  /** How many pieces of one kind lie exactly where the solved cube has one of the other. */
  const inPlaceOf = (s: MixupState, kind: string, other: string) => {
    const homes = s.pieces.filter((p) => p.kind === other).map((p) => p.poly.centroid);
    return s.pieces.filter((p, i) => {
      if (p.kind !== kind) return false;
      const c = rotateVec3(s.getPieceMatrix(i), p.poly.centroid);
      return homes.some((h) => (h[0] * c[0] + h[1] * c[1] + h[2] * c[2]) / Math.hypot(...h) / Math.hypot(...c) > 0.9995);
    }).length;
  };

  it('has 74 pieces, 17 stickers a face and 24 pieces round every ring', () => {
    const s = fresh();
    expect(['corner', 'center', 'edge', 'strip30-inner', 'strip30-med'].map((k) => count(s, k))).toEqual([8, 6, 12, 24, 24]);
    expect(s.pieces.filter((p) => p.kind === 'edge').every((p) => p.stickers.length === 2)).toBe(true);
    for (const f of ['U', 'D', 'F', 'B', 'L', 'R']) expect(s.pieces.flatMap((p) => p.stickers).filter((x) => x.face === f)).toHaveLength(17);
    for (const ring of ['M', 'E', 'S'] as const) {
      const t = s.checkTurn(ring, 1);
      expect(t.ok && t.movingIndices.length, ring).toBe(24);
    }
  });

  it('puts blocks into the centre places and edges into the strips with a 30° turn, and keeps every layer free', () => {
    const s = fresh();
    s.turn('E', 1);
    expect(inPlaceOf(s, 'strip30-med', 'center')).toBe(4);
    expect(inPlaceOf(s, 'edge', 'strip30-inner')).toBe(4);
    expect(s.legalSlices()).toHaveLength(9);
  });

  it("cycles only edges and strips with the owners' eight turns (E R2 E' L2) x 2", () => {
    const s = fresh();
    for (const m of parseMoves("E R2 E' L2 E R2 E' L2", s.sliceMap)) s.turn(m.slice, m.steps);
    expect(movedKinds(s)).toEqual(['edge', 'strip30-inner']);
  });

  it('scrambles pull every strip off its block, which plain turns of the outer layers never do', () => {
    const outer = fresh();
    const rng = mulberry32(3);
    for (let i = 0; i < 60; i++) outer.turn((['U', 'D', 'L', 'R', 'F', 'B'] as const)[Math.floor(rng() * 6)], 1 + Math.floor(rng() * 3));
    const strips = neighboursOf(outer).filter((n) => [n.a, n.b].some((i) => outer.pieces[i].kind === 'strip30-med') && [n.a, n.b].every((i) => outer.pieces[i].kind !== 'corner'));
    const together = (s: MixupState) => strips.filter((n) => s.getOrientationIndex(n.a) === s.getOrientationIndex(n.b)).length;
    expect(together(outer)).toBe(strips.length);
    for (const seed of [3, 41, 99]) {
      const s = fresh();
      const moves = scrambleMixup(s, undefined, seed);
      expect(together(s)).toBeLessThanOrEqual(2);
      expect(mixing(s).joined).toBeLessThan(0.04);
      expect(mixing(s).chunk).toBeLessThan(0.35);
      expect(mixing(s).calmestFace).toBeLessThan(0.36);
      expect(formatMoves(moves, s.sliceMap)).toBe(formatMoves(scrambleMixup(fresh(), undefined, seed), s.sliceMap));
      const again = fresh();
      for (const x of parseMoves(formatMoves(moves, again.sliceMap), again.sliceMap)) again.turn(x.slice, x.steps);
      for (const x of invertMoves(moves)) again.turn(x.slice, x.steps);
      expect(again.isSolved().solved).toBe(true);
    }
  });
});

describe('MF8 Son-Mum Hybrid 4x4+3x3', () => {
  const spec = getMixupSpec('son-mum-hybrid');

  it('has a 3x3 shell and a 4x4 in every centre', () => {
    const s = MixupState.solved(spec);
    expect([count(s, 'corner'), count(s, 'edge'), count(s, 'son')]).toEqual([8, 12, 96]);
    expect(s.pieces.flatMap((p) => p.stickers).filter((x) => x.face === 'F')).toHaveLength(24);
    expect(s.legalSlices()).toHaveLength(9);
  });

  it('always has two pieces or more across every plane through the centre', () => {
    const s = MixupState.solved(spec);
    const rng = mulberry32(77);
    for (let i = 0; i < 400; i++) {
      const free = s.legalSlices();
      const t = free[Math.floor(rng() * free.length)];
      s.tryTurn(t.id, 1 + Math.floor(rng() * (t.stepOrder - 1)));
      for (const f of ['R', 'U', 'F'] as const) {
        const across = s.pieces.filter((_, k) => {
          const c = s.worldVertices(k).map((v) => v.reduce((x, y, a) => x + y * FACES[f].normal[a], 0));
          return Math.min(...c) < -1e-5 && Math.max(...c) > 1e-5;
        });
        expect(across.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('scrambles part the son cells', () => {
    for (const seed of [1, 2, 3]) {
      const s = MixupState.solved(spec);
      const moves = scrambleMixup(s, undefined, seed);
      const can = neighboursOf(s).filter((n) => n.across === 'other');
      const joined = can.filter((n) => s.getOrientationIndex(n.a) === s.getOrientationIndex(n.b)).length;
      expect(joined / can.length).toBeLessThan(0.05);
      expect(mixing(s).chunk).toBeLessThan(0.42);
      for (const x of invertMoves(moves)) s.turn(x.slice, x.steps);
      expect(s.isSolved().solved).toBe(true);
    }
  });
});
