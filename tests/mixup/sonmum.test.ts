import { describe, expect, it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { SON_A, SON_B, SON_K } from '../../src/mixup/config';
import { invertMoves } from '../../src/mixup/notation';
import { buildAllPieceMeshSpecs } from '../../src/mixup/render/pieces';
import { scrambleMixup } from '../../src/mixup/scramble';
import { MixupState } from '../../src/mixup/state';

const spec = getMixupSpec('3x3-son-mum-v1');

function changed(state: MixupState): string[] {
  const out: string[] = [];
  for (let i = 0; i < state.pieces.length; i++) {
    if (state.getOrientationIndex(i) !== 0) out.push(state.pieces[i].label);
  }
  return out.sort();
}

describe('MF8 Son-Mum 3x3 V1 constants', () => {
  it('ties the layer plane b and the son seam a together by the 45° realignment condition', () => {
    expect(SON_B).toBeCloseTo(2 * SON_A, 12);
    // a 45° slab turn carries the son seam u = -a of a face onto the layer plane x = b
    expect((1 - SON_A) / Math.SQRT2).toBeCloseTo(SON_B, 12);
    // and the seams on the face itself are where the slanted walls meet z = 1
    expect(1 - SON_K).toBeCloseTo(SON_A, 12);
    expect(SON_B).toBeCloseTo(0.5224, 4);
    expect(SON_A).toBeCloseTo(0.2612, 4);
  });
});

describe('MF8 Son-Mum 3x3 V1 pieces', () => {
  const state = MixupState.solved(spec);

  it('has 8 corners + 12 edges + 6 x 9 son pieces and 17 stickers on every face', () => {
    expect(state.pieces).toHaveLength(74);
    expect(state.pieces.filter((p) => p.kind === 'corner')).toHaveLength(8);
    expect(state.pieces.filter((p) => p.kind === 'edge')).toHaveLength(12);
    expect(state.pieces.filter((p) => p.kind === 'son')).toHaveLength(54);
    const perFace = new Map<string, number>();
    for (const p of state.pieces) for (const s of p.stickers) perFace.set(s.face, (perFace.get(s.face) ?? 0) + 1);
    expect([...perFace.values()]).toEqual([17, 17, 17, 17, 17, 17]);
    expect(state.pieces.reduce((n, p) => n + p.stickers.length, 0)).toBe(102);
    expect(state.isSolved().solved).toBe(true);
  });

  it('lays the face stickers on the cut lines +-a and +-b (corners, bars, 3x3 son block)', () => {
    // top face (y = 1): collect the x / z extent of every piece's face polygon
    const rects: { x: [number, number]; z: [number, number]; kind: string }[] = [];
    for (const p of state.pieces) {
      if (!p.stickers.some((s) => s.face === 'U')) continue;
      const top = p.poly.vertices.filter((v) => Math.abs(v[1] - 1) < 1e-9);
      const xs = top.map((v) => v[0]);
      const zs = top.map((v) => v[2]);
      rects.push({ x: [Math.min(...xs), Math.max(...xs)], z: [Math.min(...zs), Math.max(...zs)], kind: p.kind });
    }
    expect(rects).toHaveLength(17);
    const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
    const has = (x0: number, x1: number, z0: number, z1: number) =>
      rects.some((r) => near(r.x[0], x0) && near(r.x[1], x1) && near(r.z[0], z0) && near(r.z[1], z1));
    const cuts = [-SON_B, -SON_A, SON_A, SON_B];
    // 3x3 son block
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) expect(has(cuts[i], cuts[i + 1], cuts[j], cuts[j + 1])).toBe(true);
    // 4 bars and 4 corners
    expect(has(-SON_B, SON_B, SON_B, 1)).toBe(true);
    expect(has(-SON_B, SON_B, -1, -SON_B)).toBe(true);
    expect(has(SON_B, 1, -SON_B, SON_B)).toBe(true);
    expect(has(-1, -SON_B, -SON_B, SON_B)).toBe(true);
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

describe('MF8 Son-Mum 3x3 V1 moves', () => {
  it('turns the six outer layers 90° and the three middle slabs in 45° steps, all legal from solved', () => {
    const state = MixupState.solved(spec);
    expect(state.legalSlices().map((s) => s.id).sort()).toEqual(['B', 'D', 'E', 'F', 'L', 'M', 'R', 'S', 'U']);
    for (const s of state.slices) {
      const order = s.id === 'E' || s.id === 'M' || s.id === 'S' ? 8 : 4;
      expect(s.stepOrder, s.id).toBe(order);
      expect(s.lo === -SON_B || s.hi === SON_B || s.lo === SON_B || s.hi === -SON_B, s.id).toBe(true);
    }
  });

  it('E1 F2 E-1 (the fan2cube macro h0 A² h\'0) trades six son pieces between F and one neighbour and A²-turns the F layer', () => {
    for (const dir of [1, -1] as const) {
      const s = MixupState.solved(spec);
      s.turn('E', dir);
      s.turn('F', 2);
      s.turn('E', -dir);
      const side = dir === 1 ? 'L' : 'R';
      const frontCols = dir === 1 ? ['00', '01', '02', '10', '11', '12'] : ['10', '11', '12', '20', '21', '22'];
      const sideCells = dir === 1 ? ['01', '02', '11', '12', '21', '22'] : ['01', '02', '11', '12', '21', '22'];
      const expected = [
        'Corner-DFL', 'Corner-DFR', 'Corner-UFL', 'Corner-UFR', 'Edge-DF', 'Edge-UF', `Edge-F${side}`,
        ...frontCols.map((c) => `Son-F-${c}`),
        ...sideCells.map((c) => `Son-${side}-${c}`),
      ].sort();
      expect(changed(s), `dir ${dir}`).toEqual(expected);
    }
  });

  it('keeps the six centre blocks whole until a slab is turned by 45°', () => {
    const s = MixupState.solved(spec);
    for (const m of ['U', 'R', 'F', 'D', 'L', 'B'] as const) s.turn(m, 1);
    // outer 90° turns move a centre block rigidly: all 9 pieces of a block always share one orientation
    for (const f of ['U', 'D', 'L', 'R', 'F', 'B']) {
      const o = new Set<number>();
      for (let i = 0; i < s.pieces.length; i++) if (s.pieces[i].label.startsWith(`Son-${f}-`)) o.add(s.getOrientationIndex(i));
      expect(o.size, `block ${f}`).toBe(1);
    }
  });

  it('scrambles into a deeply mixed, bandaged state and undoes it exactly', () => {
    for (const seed of [11, 22, 33]) {
      const s = MixupState.solved(spec);
      const moves = scrambleMixup(s, undefined, seed);
      expect(moves.length).toBeGreaterThan(20);
      const mixedBlocks = new Set<string>();
      for (let i = 0; i < s.pieces.length; i++) {
        if (s.pieces[i].kind !== 'son') continue;
        const home = s.pieces[i].label.split('-')[1];
        const c = s.worldCentroid(i);
        const ax = [0, 1, 2].reduce((a, b) => (Math.abs(c[b]) > Math.abs(c[a]) ? b : a), 0);
        const face = (c[ax] >= 0 ? ['R', 'U', 'F'] : ['L', 'D', 'B'])[ax];
        if (face !== home) mixedBlocks.add(s.pieces[i].label);
      }
      expect(mixedBlocks.size, `seed ${seed}`).toBeGreaterThan(20);
      for (const m of invertMoves(moves)) expect(s.tryTurn(m.slice, m.steps)).toBe(true);
      expect(s.isSolved().solved).toBe(true);
    }
  });
});
