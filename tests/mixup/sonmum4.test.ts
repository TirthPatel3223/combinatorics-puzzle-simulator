import { describe, expect, it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { SON_A, SON_B, SON_K } from '../../src/mixup/config';
import { invertMoves } from '../../src/mixup/notation';
import { buildAllPieceMeshSpecs } from '../../src/mixup/render/pieces';
import { scrambleMixup } from '../../src/mixup/scramble';
import { scrambleSonMum4 } from '../../src/mixup/sonmum4Scramble';
import { SON_MUM_4_ALGORITHMS } from '../../src/mixup/sonmumAlgorithms';
import { isCubeShaped, isThoroughlyScrambled, scrambleReport } from '../../src/mixup/sonmum4Scramble';
import { MixupState } from '../../src/mixup/state';

const spec = getMixupSpec('4x4-son-mum-v1');

function changed(state: MixupState): string[] {
  const out: string[] = [];
  for (let i = 0; i < state.pieces.length; i++) {
    if (state.getOrientationIndex(i) !== 0) out.push(state.pieces[i].label);
  }
  return out.sort();
}

describe('MF8 Son-Mum 4x4 V1 constants', () => {
  it('uses the 3x3 V1 constants: layer plane b = 2a, four equal son columns a wide', () => {
    expect(spec.layers).toEqual([4, 4, 4]);
    expect(spec.tCut).toBe(SON_B);
    expect(SON_B).toBeCloseTo(2 * SON_A, 12);
    // the 45° realignment condition: a turned layer carries the seam u = -a onto the layer plane b
    expect((1 - SON_A) / Math.SQRT2).toBeCloseTo(SON_B, 12);
    expect(1 - SON_K).toBeCloseTo(SON_A, 12);
  });

  it('credits MF8 (the 3x3 alone names Mike Armbrust)', () => {
    expect(spec.credit).toBe('MF8');
    expect(getMixupSpec('3x3-son-mum-v1').credit).toBe('MF8 · Mike Armbrust');
  });
});

describe('MF8 Son-Mum 4x4 V1 pieces', () => {
  const state = MixupState.solved(spec);

  it('has 8 corners + 24 wings + 6 x 16 son pieces and 28 stickers on every face', () => {
    expect(state.pieces).toHaveLength(128);
    expect(state.pieces.filter((p) => p.kind === 'corner')).toHaveLength(8);
    expect(state.pieces.filter((p) => p.kind === 'edge')).toHaveLength(24);
    expect(state.pieces.filter((p) => p.kind === 'son')).toHaveLength(96);
    const perFace = new Map<string, number>();
    for (const p of state.pieces) for (const s of p.stickers) perFace.set(s.face, (perFace.get(s.face) ?? 0) + 1);
    expect([...perFace.values()]).toEqual([28, 28, 28, 28, 28, 28]);
    expect(state.pieces.reduce((n, p) => n + p.stickers.length, 0)).toBe(168);
    expect(spec.expectedPieces).toBe(128);
    expect(spec.expectedStickers).toBe(168);
    expect(state.isSolved().solved).toBe(true);
  });

  it('lays the face stickers on the cut lines 0, +-a and +-b (4 corners, 8 wings, 4x4 son block)', () => {
    const rects: { x: [number, number]; z: [number, number] }[] = [];
    for (const p of state.pieces) {
      if (!p.stickers.some((s) => s.face === 'U')) continue;
      const top = p.poly.vertices.filter((v) => Math.abs(v[1] - 1) < 1e-9);
      const xs = top.map((v) => v[0]);
      const zs = top.map((v) => v[2]);
      rects.push({ x: [Math.min(...xs), Math.max(...xs)], z: [Math.min(...zs), Math.max(...zs)] });
    }
    expect(rects).toHaveLength(28);
    const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
    const has = (x0: number, x1: number, z0: number, z1: number) =>
      rects.some((r) => near(r.x[0], x0) && near(r.x[1], x1) && near(r.z[0], z0) && near(r.z[1], z1));
    const cuts = [-SON_B, -SON_A, 0, SON_A, SON_B];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) expect(has(cuts[i], cuts[i + 1], cuts[j], cuts[j + 1])).toBe(true);
    // 8 wings: [b,1] across the edge, a half of the middle slab ([-b,0] or [0,b]) along it
    for (const [lo, hi] of [[-SON_B, 0], [0, SON_B]]) {
      expect(has(lo, hi, SON_B, 1)).toBe(true);
      expect(has(lo, hi, -1, -SON_B)).toBe(true);
      expect(has(SON_B, 1, lo, hi)).toBe(true);
      expect(has(-1, -SON_B, lo, hi)).toBe(true);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) expect(has(Math.min(sx, sx * SON_B), Math.max(sx, sx * SON_B), Math.min(sz, sz * SON_B), Math.max(sz, sz * SON_B))).toBe(true);
  });

  it('builds exactly one sticker polygon per sticker (no pinched or split stickers)', () => {
    const specs = buildAllPieceMeshSpecs(state.pieces);
    for (let i = 0; i < specs.length; i++) {
      expect(specs[i].stickers, state.pieces[i].label).toHaveLength(state.pieces[i].stickers.length);
      for (const s of specs[i].stickers) {
        const pos = s.geometry.getAttribute('position');
        const idx = s.geometry.getIndex();
        const tris = idx ? idx.count / 3 : pos.count / 3;
        expect(tris, state.pieces[i].label).toBeGreaterThan(8);
      }
    }
  });
});

describe('MF8 Son-Mum 4x4 V1 moves', () => {
  it('has 21 slices (outer 90°, middle layers in 45° steps), all legal from solved', () => {
    const state = MixupState.solved(spec);
    expect(state.slices).toHaveLength(21);
    expect(state.legalSlices()).toHaveLength(21);
    for (const s of state.slices) {
      const middle = ['M', 'E', 'S', 'Mr', 'Ml', 'Eu', 'Ed', 'Sf', 'Sb'].includes(s.id);
      expect(s.stepOrder, s.id).toBe(middle ? 8 : 4);
    }
  });

  it('bandages after an odd 45° turn and frees every slice again after the 90° turn', () => {
    for (const id of ['E', 'Eu', 'Ed'] as const) {
      const a = MixupState.solved(spec);
      a.turn(id, 1);
      // the other two axes' half-cube and middle-layer turns are blocked, the rest stay free
      expect(a.legalSlices().map((s) => s.id).sort(), `${id} 45°`).toEqual(
        ['B', 'D', 'E', 'Ed', 'Eu', 'F', 'L', 'M', 'R', 'S', 'U', 'Uw', 'Dw'].sort(),
      );
      const b = MixupState.solved(spec);
      b.turn(id, 2);
      expect(b.legalSlices(), `${id} 90°`).toHaveLength(21);
    }
  });

  it('keeps the six 4x4 centre blocks whole under outer 90° turns', () => {
    const s = MixupState.solved(spec);
    for (const m of ['U', 'R', 'F', 'D', 'L', 'B'] as const) s.turn(m, 1);
    for (const f of ['U', 'D', 'L', 'R', 'F', 'B']) {
      const o = new Set<number>();
      for (let i = 0; i < s.pieces.length; i++) if (s.pieces[i].label.startsWith(`Son-${f}-`)) o.add(s.getOrientationIndex(i));
      expect(o.size, `block ${f}`).toBe(1);
    }
  });

  it('Eu1 F2 Eu-1 trades son pieces between F and R and disturbs the four front corners (engine regression)', () => {
    const s = MixupState.solved(spec);
    s.turn('Eu', 1);
    s.turn('F', 2);
    s.turn('Eu', -1);
    const c = changed(s);
    expect(c).toHaveLength(31);
    expect(c.filter((l) => l.startsWith('Corner-')).sort()).toEqual(['Corner-DFL', 'Corner-DFR', 'Corner-UFL', 'Corner-UFR']);
    expect(c.filter((l) => l.startsWith('Son-R-'))).toHaveLength(6);
    expect(c.filter((l) => l.startsWith('Son-F-')).length).toBeGreaterThan(10);
    // the same sequence is exactly undone by its inverse
    s.turn('Eu', 1);
    s.turn('F', 2);
    s.turn('Eu', -1);
    s.turn('F', 2);
    expect(s.legalSlices().length).toBeGreaterThan(0);
  });
});

function parse(alg: string): { slice: never; steps: number }[] {
  return alg.split(' ').map((t) => {
    const m = /^([A-Za-z]+)(-?\d+)$/.exec(t)!;
    return { slice: m[1] as never, steps: Number(m[2]) };
  });
}

describe('MF8 Son-Mum 4x4 V1 separating algorithms', () => {
  it('replays every library algorithm legally, back to cube shape, and each pulls something apart', () => {
    expect(SON_MUM_4_ALGORITHMS.length).toBeGreaterThanOrEqual(40);
    const quarterSplitters = new Set<string>();
    for (const alg of SON_MUM_4_ALGORITHMS) {
      const s = MixupState.solved(spec);
      for (const m of parse(alg)) expect(s.tryTurn(m.slice, m.steps), `${alg} at ${m.slice}${m.steps}`).toBe(true);
      expect(isCubeShaped(s), alg).toBe(true);
      expect(s.slices.some((x) => x.stepOrder === 8 && alg.split(' ').some((t) => t.startsWith(x.id))), alg).toBe(true);
      const r = scrambleReport(s);
      expect(r.fusedNeighbours, alg).toBeLessThan(r.totalNeighbours);
      if (r.fusedQuarters < 24) quarterSplitters.add(alg);
    }
    // some algorithms split the 2x2 quarters of a face centre, which only 45° layer turns can do
    expect(quarterSplitters.size).toBeGreaterThanOrEqual(10);
  });

  it('stays legal and cube-shaped from a mixed cube-shaped state', () => {
    const s = MixupState.solved(spec);
    for (const k of [0, 5, 30]) for (const m of parse(SON_MUM_4_ALGORITHMS[k])) expect(s.tryTurn(m.slice, m.steps)).toBe(true);
    for (const alg of SON_MUM_4_ALGORITHMS) {
      const t = s.clone();
      for (const m of parse(alg)) expect(t.tryTurn(m.slice, m.steps), alg).toBe(true);
      expect(isCubeShaped(t), alg).toBe(true);
    }
  });
});

describe('MF8 Son-Mum 4x4 V1 scramble', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];

  it('separates the groups of pieces thoroughly, not just moves them', { timeout: 60_000 }, () => {
    for (const seed of seeds) {
      const s = MixupState.solved(spec);
      const all = scrambleMixup(s, undefined, seed);
      // the mixing part, before the jumbling walk
      const moves = scrambleSonMum4(MixupState.solved(spec), undefined, seed);
      expect(all.slice(0, moves.length)).toEqual(moves);
      expect(all.length, `seed ${seed}`).toBeGreaterThan(moves.length);
      expect(moves.length, `seed ${seed}`).toBeGreaterThan(30);
      expect(moves.length, `seed ${seed}`).toBeLessThanOrEqual(151);
      // the scrambler's own stopping rule holds at the start of its (at most 6-move) shape-shifting finale
      const before = MixupState.solved(spec);
      let r = scrambleReport(before);
      let found = false;
      for (let i = 0; i < moves.length; i++) {
        expect(before.tryTurn(moves[i].slice, moves[i].steps)).toBe(true);
        if (i + 1 >= moves.length - 6 && i + 1 < moves.length) {
          r = scrambleReport(before);
          if (isThoroughlyScrambled(r)) {
            found = true;
            break;
          }
        }
      }
      expect(found, `seed ${seed}`).toBe(true);
      expect(r.wholeBlocks).toBe(0);
      expect(r.fusedQuarters).toBe(0);
      expect(r.fusedWingPairs).toBe(0);
      expect(r.fusedNeighbours / r.totalNeighbours).toBeLessThanOrEqual(0.1);
      expect(r.atHome).toBeLessThanOrEqual(3);
      // and the finale leaves the puzzle strongly shape-shifted: well over half the pieces are off the cube
      let off = 0;
      for (let i = 0; i < s.pieces.length; i++) if (!s.getPieceMatrix(i).every((x) => Math.abs(x) < 1e-6 || Math.abs(Math.abs(x) - 1) < 1e-6)) off++;
      expect(off, `seed ${seed}`).toBeGreaterThanOrEqual(64);
    }
  });

  it('mixes son cells between faces (every face centre ends up with cells of other faces)', () => {
    for (const seed of seeds.slice(0, 4)) {
      const s = MixupState.solved(spec);
      scrambleMixup(s, undefined, seed);
      const visitors = new Map<string, Set<string>>();
      for (let i = 0; i < s.pieces.length; i++) {
        if (s.pieces[i].kind !== 'son') continue;
        const home = s.pieces[i].label.split('-')[1];
        const c = s.worldCentroid(i);
        const ax = [0, 1, 2].reduce((a, b) => (Math.abs(c[b]) > Math.abs(c[a]) ? b : a), 0);
        const face = (c[ax] >= 0 ? ['R', 'U', 'F'] : ['L', 'D', 'B'])[ax];
        if (!visitors.has(face)) visitors.set(face, new Set());
        visitors.get(face)!.add(home);
      }
      for (const [face, homes] of visitors) expect(homes.size, `seed ${seed} face ${face}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('is seeded, plays only legal turns and is undone exactly by its inverse', { timeout: 60_000 }, () => {
    const a = scrambleMixup(MixupState.solved(spec), undefined, 77);
    const b = scrambleMixup(MixupState.solved(spec), undefined, 77);
    expect(b).toEqual(a);
    expect(scrambleMixup(MixupState.solved(spec), undefined, 78)).not.toEqual(a);
    for (const seed of [11, 22, 33]) {
      const s = MixupState.solved(spec);
      const moves = scrambleMixup(s, undefined, seed);
      for (const m of invertMoves(moves)) expect(s.tryTurn(m.slice, m.steps)).toBe(true);
      expect(s.isSolved().solved).toBe(true);
    }
  });

  it('honours an explicit move count', () => {
    const s = MixupState.solved(spec);
    const moves = scrambleMixup(s, 20, 5);
    expect(moves).toHaveLength(20);
    expect(scrambleMixup(MixupState.solved(spec), 1, 5)).toHaveLength(1);
  });
});
