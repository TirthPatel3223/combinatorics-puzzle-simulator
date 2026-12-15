import { describe, expect, it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { SON_A, SON_B } from '../../src/mixup/config';
import { invertMoves, parseMoves } from '../../src/mixup/notation';
import { buildAllPieceMeshSpecs } from '../../src/mixup/render/pieces';
import { scrambleMixup } from '../../src/mixup/scramble';
import { faceMixing, fusedPairFraction, isCubic, movedCount } from '../../src/mixup/sonmumMetrics';
import { MixupState } from '../../src/mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';

const spec = getMixupSpec('4x4-son-mum-v3');

function changed(state: MixupState): string[] {
  const out: string[] = [];
  for (let i = 0; i < state.pieces.length; i++) {
    if (state.getOrientationIndex(i) !== 0) out.push(state.pieces[i].label);
  }
  return out.sort();
}

describe('MF8 Son-Mum 4x4 V3 pieces', () => {
  const state = MixupState.solved(spec);

  it('has 8 corners + 24 wings + 6 x 9 son cells and 21 stickers on every face', () => {
    expect(state.pieces).toHaveLength(86);
    expect(state.pieces.filter((p) => p.kind === 'corner')).toHaveLength(8);
    expect(state.pieces.filter((p) => p.kind === 'edge')).toHaveLength(24);
    expect(state.pieces.filter((p) => p.kind === 'son')).toHaveLength(54);
    const perFace = new Map<string, number>();
    for (const p of state.pieces) for (const s of p.stickers) perFace.set(s.face, (perFace.get(s.face) ?? 0) + 1);
    expect([...perFace.values()]).toEqual([21, 21, 21, 21, 21, 21]);
    expect(state.pieces.reduce((n, p) => n + p.stickers.length, 0)).toBe(126);
    expect(spec.expectedPieces).toBe(86);
    expect(spec.expectedStickers).toBe(126);
    expect(state.isSolved().solved).toBe(true);
  });

  it('lays the face stickers on the cut lines 0, +-a and +-b (4 corners, 8 wings, 3x3 son block with a 2a centre)', () => {
    const rects: { x: [number, number]; z: [number, number] }[] = [];
    for (const p of state.pieces) {
      if (!p.stickers.some((s) => s.face === 'U')) continue;
      const top = p.poly.vertices.filter((v) => Math.abs(v[1] - 1) < 1e-9);
      const xs = top.map((v) => v[0]);
      const zs = top.map((v) => v[2]);
      rects.push({ x: [Math.min(...xs), Math.max(...xs)], z: [Math.min(...zs), Math.max(...zs)] });
    }
    expect(rects).toHaveLength(21);
    const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
    const has = (x0: number, x1: number, z0: number, z1: number) =>
      rects.some((r) => near(r.x[0], x0) && near(r.x[1], x1) && near(r.z[0], z0) && near(r.z[1], z1));
    const cuts = [-SON_B, -SON_A, SON_A, SON_B];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) expect(has(cuts[i], cuts[i + 1], cuts[j], cuts[j + 1])).toBe(true);
    // the centre cell is 2a wide on both axes: no seam at 0 inside the son block
    expect(has(-SON_A, SON_A, -SON_A, SON_A)).toBe(true);
    // 8 wings (2 per edge, split at 0) and 4 corners
    for (const [lo, hi] of [[0, SON_B], [-SON_B, 0]] as const) {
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
    }
  });
});

describe('MF8 Son-Mum 4x4 V3 moves', () => {
  it('has the 3x3 slice set: outer layers 90°, middle slabs 45°; all nine legal from solved', () => {
    const state = MixupState.solved(spec);
    expect(state.slices.map((s) => s.id).sort()).toEqual(['B', 'D', 'E', 'F', 'L', 'M', 'R', 'S', 'U']);
    expect(state.legalSlices().map((s) => s.id).sort()).toEqual(['B', 'D', 'E', 'F', 'L', 'M', 'R', 'S', 'U']);
    for (const s of state.slices) expect(s.stepOrder, s.id).toBe(['E', 'M', 'S'].includes(s.id) ? 8 : 4);
  });

  it('the 4x4 V1 0-plane slices would be blocked from solved: the centre cell straddles the 0 plane', () => {
    // Same piece set, 4-layer slice set: every plane-0 slice (half cubes and thin inner layers) is blocked.
    const four = MixupState.solved({ ...spec, layers: [4, 4, 4] });
    expect(four.slices).toHaveLength(21);
    expect(four.legalSlices().map((s) => s.id).sort()).toEqual(['B', 'D', 'E', 'F', 'L', 'M', 'R', 'S', 'U']);
  });

  it("E' F2 E trades six son cells of F with six of R and moves the two wings of three edges together", () => {
    const s = MixupState.solved(spec);
    s.turn('E', 1);
    s.turn('F', 2);
    s.turn('E', -1);
    const wings = (e: string) => [`Wing-${e}-m`, `Wing-${e}-p`];
    const expected = [
      'Corner-DFL', 'Corner-DFR', 'Corner-UFL', 'Corner-UFR',
      ...wings('DF'), ...wings('UF'), ...wings('FL'),
      ...['00', '01', '02', '10', '11', '12'].map((c) => `Son-F-${c}`),
      ...['01', '02', '11', '12', '21', '22'].map((c) => `Son-L-${c}`),
    ].sort();
    expect(changed(s)).toEqual(expected);
    expect(isCubic(s)).toBe(true);
  });

  it('never splits the two wings of an edge: random legal walks keep every wing pair rigid', () => {
    const rng = mulberry32(5);
    const s = MixupState.solved(spec);
    const pairs: [number, number][] = [];
    const byEdge = new Map<string, number[]>();
    s.pieces.forEach((p, i) => {
      if (p.kind !== 'edge') return;
      const key = p.label.split('-')[1];
      byEdge.set(key, [...(byEdge.get(key) ?? []), i]);
    });
    for (const idx of byEdge.values()) pairs.push([idx[0], idx[1]]);
    expect(pairs).toHaveLength(12);
    for (let k = 0; k < 300; k++) {
      const legal = s.legalSlices();
      const sl = legal[Math.floor(rng() * legal.length)];
      s.tryTurn(sl.id, sl.stepOrder === 4 ? [1, -1, 2][Math.floor(rng() * 3)] : [1, -1, 2, 3, -3][Math.floor(rng() * 5)]);
      for (const [a, b] of pairs) expect(s.getOrientationIndex(a)).toBe(s.getOrientationIndex(b));
    }
  });

  it('has the same separating algorithms as the 3x3 V1 (E L2 R2 E\' returns to cube form)', () => {
    const parsed = parseMoves("E L2 R2 E'", MixupState.solved(spec).sliceMap);
    const s = MixupState.solved(spec);
    for (const m of parsed) expect(s.tryTurn(m.slice, m.steps)).toBe(true);
    expect(isCubic(s)).toBe(true);
    let sons = 0;
    s.pieces.forEach((p, i) => {
      if (p.kind === 'son' && s.getOrientationIndex(i) !== 0) sons++;
    });
    expect(sons).toBe(24);
    expect(Math.round((1 - fusedPairFraction(s)) * 216)).toBe(72);
  });

  it('scrambles by separating the son blocks, ends out of cube shape and undoes exactly', () => {
    let fusedSum = 0;
    const seeds = [11, 22, 33, 44];
    for (const seed of seeds) {
      const s = MixupState.solved(spec);
      const moves = scrambleMixup(s, undefined, seed);
      expect(moves.length, `seed ${seed}`).toBeGreaterThan(50);
      const replay = MixupState.solved(spec);
      for (const m of moves) expect(replay.tryTurn(m.slice, m.steps)).toBe(true);
      for (let i = 0; i < s.pieces.length; i++) {
        s.getPieceMatrix(i).forEach((x, k) => expect(x).toBeCloseTo(replay.getPieceMatrix(i)[k], 9));
      }
      fusedSum += fusedPairFraction(s);
      expect(movedCount(s), `seed ${seed} moved`).toBeGreaterThanOrEqual(70);
      expect(faceMixing(s), `seed ${seed} face mixing`).toBeGreaterThan(3.5);
      expect(isCubic(s), `seed ${seed} shape-shifted`).toBe(false);
      for (const m of invertMoves(moves)) expect(s.tryTurn(m.slice, m.steps)).toBe(true);
      expect(s.isSolved().solved).toBe(true);
    }
    expect(fusedSum / seeds.length).toBeLessThan(0.08);
  });
});
