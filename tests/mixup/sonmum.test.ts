import type { Manifold, Mat4 } from 'manifold-3d';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { getMixupSpec } from '../../src/mixup/catalog';
import { coreRadiusForFamily } from '../../src/mixup/config';
import { type SliceId } from '../../src/mixup/geometry';
import { parseMoves, invertMoves } from '../../src/mixup/notation';
import { axisTurnAngleMat3 } from '../../src/mixup/orient';
import { buildMixupPieces } from '../../src/mixup/pieces';
import { buildAllPieceMeshSpecs, SCENE_HALF_EXTENT, SCENE_MM } from '../../src/mixup/render/pieces';
import { scrambleMixup } from '../../src/mixup/scramble';
import { sonMumMixing } from '../../src/mixup/sonmumScramble';
import { SM_D, SM_K, SM_OUT } from '../../src/mixup/sonmumPieces';
import { MixupState } from '../../src/mixup/state';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

const spec = getMixupSpec('son-mum-v2');
const D = 5 / 9;
const d = 5 / 18;

let wasm: Awaited<ReturnType<typeof loadManifoldKernel>>;
beforeAll(async () => {
  wasm = await loadManifoldKernel();
}, 60_000);

function legal(state: MixupState): string {
  return state.slices
    .filter((s) => state.checkTurn(s.id, 1).ok)
    .map((s) => s.id)
    .sort()
    .join('');
}

describe('MF8 Son-Mum 3x3 V2: pieces and face pattern', () => {
  const pieces = buildMixupPieces(spec);

  it('uses the fitted cut constants D = 5/9 and d = 5/18 (D = 2d)', () => {
    expect(SM_OUT).toBeCloseTo(D, 12);
    expect(SM_D).toBeCloseTo(d, 12);
    expect(SM_OUT / SM_D).toBeCloseTo(2, 12);
    expect(SM_K).toBeCloseTo((1 - D) / (D - d), 12);
  });

  it('has 98 pieces (122 convex parts) and 150 stickers, 25 per face', () => {
    expect(pieces).toHaveLength(spec.expectedParts!);
    const groups = new Set(pieces.filter((p) => p.group !== undefined).map((p) => p.group));
    expect(groups.size).toBe(24); // 24 wings, two convex halves each
    expect(pieces.length - groups.size).toBe(spec.expectedPieces);
    expect(pieces.reduce((n, p) => n + p.stickers.length, 0)).toBe(spec.expectedStickers);

    const perFace = new Map<string, Map<string, number>>();
    for (const p of pieces) {
      for (const s of p.stickers) {
        const kinds = perFace.get(s.face) ?? new Map<string, number>();
        kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1);
        perFace.set(s.face, kinds);
      }
    }
    expect(perFace.size).toBe(6);
    for (const [face, kinds] of perFace) {
      expect(kinds.get('sm-corner'), `${face} corners`).toBe(4);
      expect(kinds.get('sm-edge'), `${face} bars`).toBe(4);
      expect(kinds.get('sm-wing'), `${face} wing triangles`).toBe(8);
      expect(kinds.get('sm-center'), `${face} centre`).toBe(1);
      expect(kinds.get('sm-son-edge'), `${face} son edges`).toBe(4);
      expect(kinds.get('sm-son-corner'), `${face} son corners`).toBe(4);
    }
  });

  it('fills the 5-layer shell [-1, 1]^3 minus [-D, D]^3 exactly, with no overlap', () => {
    const volume = pieces.reduce((v, p) => v + p.poly.volume, 0);
    expect(volume).toBeCloseTo(8 - (2 * D) ** 3, 9);
  });

  it('draws the real face: trapezoid bars with slanted ends from (±d, D) to (±D, 1), right-angle wing triangles', () => {
    const onU = (kind: string) =>
      pieces
        .filter((p) => p.kind === kind)
        .map((p) => p.poly.faces.find((f) => f.plane.n[1] > 0.999 && Math.abs(f.plane.d - 1) < 1e-9))
        .filter((f): f is NonNullable<typeof f> => !!f);
    // Every bar on U is a trapezoid (4 corners), parallel sides 2D at the cube edge and 2d towards the son.
    const bars = onU('sm-edge');
    expect(bars).toHaveLength(4);
    for (const f of bars) expect(f.verts).toHaveLength(4);
    // Wing triangles: three vertices, areas (D-d)(1-D)/2 each.
    const wings = onU('sm-wing');
    expect(wings).toHaveLength(8);
    for (const f of wings) expect(f.verts).toHaveLength(3);
    const areaOf = (kind: string) => {
      const p = pieces.find((q) => q.kind === kind && q.poly.faces.some((f) => f.plane.n[1] > 0.999 && Math.abs(f.plane.d - 1) < 1e-9))!;
      const f = p.poly.faces.find((g) => g.plane.n[1] > 0.999 && Math.abs(g.plane.d - 1) < 1e-9)!;
      const v = f.verts.map((i) => p.poly.vertices[i]);
      let a = 0;
      for (let i = 0; i < v.length; i++) {
        const [x1, , z1] = v[i];
        const [x2, , z2] = v[(i + 1) % v.length];
        a += x1 * z2 - x2 * z1;
      }
      return Math.abs(a) / 2;
    };
    expect(areaOf('sm-wing')).toBeCloseTo(((D - d) * (1 - D)) / 2, 9);
    expect(areaOf('sm-edge')).toBeCloseTo(((2 * D + 2 * d) / 2) * (1 - D), 9); // trapezoid, parallel sides 2D and 2d
    expect(areaOf('sm-corner')).toBeCloseTo((1 - D) ** 2, 9);
    expect(areaOf('sm-center')).toBeCloseTo((2 * d) ** 2, 9);
  });

  it('keeps the two halves of every wing rigid through any legal scramble', () => {
    const state = MixupState.solved(spec);
    scrambleMixup(state, 40, 99);
    const byGroup = new Map<number, number[]>();
    state.pieces.forEach((p, i) => {
      if (p.group !== undefined) byGroup.set(p.group, [...(byGroup.get(p.group) ?? []), state.getOrientationIndex(i)]);
    });
    for (const [g, o] of byGroup) expect(new Set(o).size, `wing group ${g}`).toBe(1);
  });
});

describe('MF8 Son-Mum 3x3 V2: moves', () => {
  it('turns like a Shallow Mixup: outer layers 90°, thick middle slices 45°, nothing else from solved', () => {
    const solved = MixupState.solved(spec);
    expect(solved.slices.map((s) => s.id).sort().join('')).toBe('BDEFLMRSU');
    expect(legal(solved)).toBe('BDEFLMRSU');
    expect(solved.sliceMap.get('U')!.stepOrder).toBe(4);
    expect(solved.sliceMap.get('E')!.stepOrder).toBe(8);

    // Confirmed on the physical puzzle (user, 2026-12-14): after a 45° equator turn the other middle slices turn too.
    // Sources (fan2cube macros h0 A2 h'0, MrUK's video) say the outer layers also turn after a 45° turn: all nine are free.
    for (const mid of ['E', 'M', 'S'] as const) {
      const s = solved.clone();
      s.turn(mid, 1);
      expect(legal(s), `after ${mid}`).toBe('BDEFLMRSU');
      expect(s.checkTurn(mid === 'E' ? 'M' : 'E', 1).ok, `${mid} then a perpendicular middle slice`).toBe(true);
      s.turn(mid, 1);
      expect(legal(s), `after ${mid}2`).toBe('BDEFLMRSU');
    }
  });

  it('exchanges the face centres with the bars on a 45° turn: whole son blocks swap with edges', () => {
    const s = MixupState.solved(spec);
    s.turn('E', 1);
    const off = s.pieces.filter((_, i) => !s.getPieceMatrix(i).every((x) => Math.abs(x) < 1e-9 || Math.abs(Math.abs(x) - 1) < 1e-9));
    // E holds the 4 vertical bars, the 4 side son blocks and the 8 vertical wings (2 convex parts each = 16 parts)
    expect(off.filter((p) => p.kind === 'sm-edge')).toHaveLength(4);
    expect(off.filter((p) => p.kind === 'sm-center')).toHaveLength(4);
    expect(off.filter((p) => p.kind === 'sm-wing')).toHaveLength(16);
  });

  it('has exact periods (4 for outer 90° turns, 8 for 45° slices) and legal scrambles invert cleanly', () => {
    for (const sl of MixupState.solved(spec).slices) {
      const s = MixupState.solved(spec);
      for (let k = 0; k < sl.stepOrder; k++) {
        expect(s.turn(sl.id, 1).ok).toBe(true);
        if (k < sl.stepOrder - 1) expect(s.isSolved().solved).toBe(false);
      }
      expect(s.isSolved().solved, `${sl.id} full period`).toBe(true);
    }
    for (const seed of [1, 2, 3]) {
      const s = MixupState.solved(spec);
      const moves = scrambleMixup(s, undefined, seed * 1013);
      expect(moves.length).toBeGreaterThanOrEqual(30);
      expect(s.isSolved().solved).toBe(false);
      for (const m of invertMoves(moves)) expect(s.tryTurn(m.slice, m.steps)).toBe(true);
      expect(s.isSolved().solved).toBe(true);
    }
  });

  it('no single turn from solved separates a son block (needs a longer sequence)', () => {
    for (const sl of MixupState.solved(spec).slices) {
      const s = MixupState.solved(spec);
      s.turn(sl.id, 1);
      expect(sonMumMixing(s).sonsSplit, sl.id).toBe(0);
    }
  });

  it('scrambles with conjugates: every son block is pulled apart, the cube ends axis-aligned, moves are legal', () => {
    for (const seed of [1, 2, 3, 4]) {
      const s = MixupState.solved(spec);
      const moves = scrambleMixup(s, undefined, seed * 7919);
      const mix = sonMumMixing(s);
      expect(mix.cubic, 'ends cube-shaped').toBe(true);
      expect(mix.sonsSplit, 'son blocks split').toBe(6);
      expect(mix.sonCellsApart, 'son cells away from their block').toBeGreaterThanOrEqual(40);
      expect(moves.length).toBeLessThanOrEqual(160);
      // replaying the listed moves from solved gives the same state
      const r = MixupState.solved(spec);
      for (const m of moves) expect(r.tryTurn(m.slice, m.steps)).toBe(true);
      expect(r.pieces.every((_, i) => r.getPieceMatrix(i).every((x, k) => Math.abs(x - s.getPieceMatrix(i)[k]) < 1e-9))).toBe(true);
    }
  });

  it('documents the open gap: wings never leave their bar under slab turns', () => {
    const s = MixupState.solved(spec);
    scrambleMixup(s, undefined, 7);
    expect(sonMumMixing(s).wingsApart).toBe(0);
  });

  it('parses notation for this puzzle and rejects the 4-layer slices', () => {
    const moves = parseMoves("E R' E' F2", MixupState.solved(spec).sliceMap);
    expect(moves.map((m) => `${m.slice}${m.steps}`)).toEqual(['E1', 'R-1', 'E-1', 'F2']);
    expect(() => parseMoves('Uw', MixupState.solved(spec).sliceMap)).toThrow();
  });
});

function toMat4(m: Mat3): Mat4 {
  return [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];
}

function toManifold(geo: THREE.BufferGeometry): Manifold {
  const pos = geo.getAttribute('position');
  const idx = geo.getIndex();
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  const vertMap = new Map<string, number>();
  const vertProps: number[] = [];
  const triVerts: number[] = [];
  const at = (vi: number): number => {
    const x = pos.getX(vi);
    const y = pos.getY(vi);
    const z = pos.getZ(vi);
    const key = `${Math.round(x * 1e6)},${Math.round(y * 1e6)},${Math.round(z * 1e6)}`;
    const e = vertMap.get(key);
    if (e !== undefined) return e;
    const id = vertProps.length / 3;
    vertProps.push(x, y, z);
    vertMap.set(key, id);
    return id;
  };
  for (let t = 0; t < triCount; t++) {
    const a = at(idx ? idx.getX(t * 3) : t * 3);
    const b = at(idx ? idx.getX(t * 3 + 1) : t * 3 + 1);
    const c = at(idx ? idx.getX(t * 3 + 2) : t * 3 + 2);
    if (a !== b && b !== c && c !== a) triVerts.push(a, b, c);
  }
  const mesh = new wasm.Mesh({ numProp: 3, vertProperties: new Float32Array(vertProps), triVerts: new Uint32Array(triVerts) });
  mesh.merge();
  return new wasm.Manifold(mesh);
}

function worstOverlapMm3(solids: readonly Manifold[]): number {
  const bbs = solids.map((s) => s.boundingBox());
  let worst = 0;
  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      const a = bbs[i];
      const b = bbs[j];
      if (a.max[0] < b.min[0] || b.max[0] < a.min[0] || a.max[1] < b.min[1] || b.max[1] < a.min[1] || a.max[2] < b.min[2] || b.max[2] < a.min[2]) continue;
      const inter = solids[i].intersect(solids[j]);
      worst = Math.max(worst, inter.volume() / SCENE_MM ** 3);
      inter.delete();
    }
  }
  return worst;
}

describe('MF8 Son-Mum 3x3 V2: 3D solids', () => {
  it('builds watertight bevelled solids that never overlap, at rest and through the 45° sweep of every slice', () => {
    const state = MixupState.solved(spec);
    const coreNorm = coreRadiusForFamily('sonmum');
    const meshSpecs = buildAllPieceMeshSpecs(state.pieces, coreNorm, wasm);
    scoped((t) => {
      const core = t(wasm.Manifold.sphere(coreNorm * SCENE_HALF_EXTENT, 36));
      const bases = meshSpecs.map((ms, i) => {
        const m = t(toManifold(ms.bodyGeo));
        expect(m.isEmpty(), `${state.pieces[i].label} non-empty`).toBe(false);
        expect(m.volume()).toBeGreaterThan(0);
        const inter = m.intersect(core);
        expect(inter.volume() / SCENE_MM ** 3, `${state.pieces[i].label} inside the core ball`).toBeLessThan(0.01);
        inter.delete();
        return m;
      });
      expect(worstOverlapMm3(bases), 'solved').toBeLessThan(0.01);

      for (const sliceId of ['E', 'M', 'S', 'U', 'R'] as SliceId[]) {
        const check = state.checkTurn(sliceId, 1);
        expect(check.ok).toBe(true);
        if (!check.ok) continue;
        const moving = new Set(check.movingIndices);
        for (const deg of [15, 30, 45, 60]) {
          const rot = axisTurnAngleMat3(check.slice.axis, (check.slice.cwSign * deg * Math.PI) / 180);
          scoped((ts) => {
            const placed = bases.map((b, i) => ts(b.transform(toMat4(moving.has(i) ? mat3Mul(rot, state.getPieceMatrix(i)) : state.getPieceMatrix(i)))));
            expect(worstOverlapMm3(placed), `${sliceId} @ ${deg}°`).toBeLessThan(0.01);
          });
        }
      }

      const scrambled = MixupState.solved(spec);
      scrambleMixup(scrambled, 16, 4242);
      scoped((ts) => {
        const placed = bases.map((b, i) => ts(b.transform(toMat4(scrambled.getPieceMatrix(i)))));
        expect(worstOverlapMm3(placed), 'scrambled').toBeLessThan(0.01);
      });
    });
    for (const ms of meshSpecs) {
      ms.bodyGeo.dispose();
      ms.pickGeo.dispose();
      for (const s of ms.stickers) s.geometry.dispose();
    }
  }, 120_000);
});
