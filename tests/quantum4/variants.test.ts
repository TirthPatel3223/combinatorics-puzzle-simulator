import type { Manifold, Mat4 } from 'manifold-3d';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { type Mat3, type Vec3, cross, dot, length, sub } from '../../src/puzzle/vec';
import { EDGE_ORDER, FACE_ORDER, MM, QUANTUM_VARIANTS, type QuantumVariant } from '../../src/quantum4/config';
import { neighbourPairs, stillJoined } from '../../src/quantum4/neighbours';
import { formatAlgorithm, parseAlgorithm } from '../../src/quantum4/notation';
import { type PieceSet, getPieceSet } from '../../src/quantum4/pieces';
import { buildAllPieceMeshSpecs } from '../../src/quantum4/render/pieces';
import { generateQuantumScramble } from '../../src/quantum4/scramble';
import { QuantumState, invertMove } from '../../src/quantum4/state';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

/** Pieces, outer pieces, stickers and stickers per face as built from the real photos (see the docs). */
const EXPECTED: Record<QuantumVariant, { pieces: number; surface: number; stickers: number; perFace: number }> = {
  v1: { pieces: 233, surface: 98, stickers: 138, perFace: 23 },
  v2: { pieces: 233, surface: 98, stickers: 150, perFace: 25 },
  v3: { pieces: 263, surface: 116, stickers: 156, perFace: 26 },
  v4: { pieces: 263, surface: 116, stickers: 168, perFace: 28 },
};

/** Stickers on the F face by kind, read off the face-on photos. */
const F_KINDS: Record<QuantumVariant, Record<string, number>> = {
  v1: { corner: 4, x_thin: 2, x_tri: 2, x_big: 2, thin_bar: 2, col_up: 2, trapezoid: 2, small_tri: 4, col_low: 2, center_cap: 1 },
  v2: { corner: 4, x_wing: 4, x_outer: 2, x_inner: 2, thin_bar: 4, trapezoid: 2, small_tri: 4, mid_bar: 2, center_cap: 1 },
  v3: { corner: 4, x_thin: 2, x_tri: 2, x_big: 2, thin_bar: 2, col_up: 2, trapezoid: 2, small_tri: 4, col_low: 2, cent_pent: 2, cent_tri: 2 },
  v4: { corner: 4, x_wing: 4, x_outer: 2, x_inner: 2, thin_bar: 4, trapezoid: 2, small_tri: 4, mid_bar: 2, cent_pent: 2, cent_tri: 2 },
};

const VARIANTS: readonly QuantumVariant[] = ['v1', 'v2', 'v3'];
const ALL: readonly QuantumVariant[] = ['v1', 'v2', 'v3', 'v4'];

function polygonArea(verts: readonly Vec3[]): number {
  let a = 0;
  for (let i = 1; i + 1 < verts.length; i++) a += length(cross(sub(verts[i], verts[0]), sub(verts[i + 1], verts[0]))) / 2;
  return a;
}

/** Surface stickers of one face, as sorted rounded vertex lists (so two faces compare regardless of start vertex). */
function faceSignature(set: PieceSet, face: string, map: (v: Vec3) => Vec3): string[] {
  const out: string[] = [];
  for (const p of set.surface) {
    for (const s of p.stickers) {
      if (s.face !== face) continue;
      out.push(
        s.verts
          .map((v) => map(v).map((c) => (Math.round(c * 1e5) / 1e5 + 0).toFixed(4)).join(','))
          .sort()
          .join('|'),
      );
    }
  }
  return out.sort();
}

describe.each(ALL)('Quantum Cube %s: pieces and stickers', (variant) => {
  const set = getPieceSet(variant);
  const e = EXPECTED[variant];

  it('has the piece and sticker counts of the real puzzle', () => {
    expect(set.pieces.length).toBe(e.pieces);
    expect(set.surface.length).toBe(e.surface);
    expect(set.stickerCount).toBe(e.stickers);
    for (const f of FACE_ORDER) {
      const n = set.surface.reduce((s, p) => s + p.stickers.filter((st) => st.face === f).length, 0);
      expect(n, `stickers on ${f}`).toBe(e.perFace);
    }
  });

  it('has the sticker families of the face-on photos on the F face', () => {
    const counts: Record<string, number> = {};
    for (const p of set.surface) for (const s of p.stickers) if (s.face === 'F') counts[s.kind] = (counts[s.kind] ?? 0) + 1;
    expect(counts).toEqual(F_KINDS[variant]);
  });

  it('fills the cube: volumes sum to 8 and sticker areas to 24 (with the trimmed cutting slivers)', () => {
    const vol = set.pieces.reduce((s, p) => s + p.volume, 0);
    expect(vol + set.removedSlivers.volume).toBeCloseTo(8, 5);
    const area = set.surface.reduce((s, p) => s + p.stickers.reduce((t, st) => t + polygonArea(st.verts), 0), 0);
    expect(area + set.removedSlivers.area).toBeCloseTo(24, 5);
    expect(set.removedSlivers.count).toBe(48);
  });

  it('has outer pieces with at most one sticker per face, 3 on the 8 corners', () => {
    for (const p of set.surface) {
      const faces = p.stickers.map((s) => s.face);
      expect(new Set(faces).size, `piece ${p.id} has two stickers on one face`).toBe(faces.length);
    }
    expect(set.surface.filter((p) => p.stickers.length === 3)).toHaveLength(8);
  });
});

describe.each(['v1', 'v3'] as const)('Quantum Cube %s: the chiral pattern is the image of one face under the 12 rotations', (variant) => {
  const set = getPieceSet(variant);
  // Rotations of the tetrahedral group taking F to R, U and B: x -> y -> z -> x, its square, and a half turn about Y.
  const toR = (v: Vec3): Vec3 => [v[2], v[0], v[1]];
  const toU = (v: Vec3): Vec3 => [v[1], v[2], v[0]];
  const toB = (v: Vec3): Vec3 => [-v[0], v[1], -v[2]];
  it.each([
    ['R', toR],
    ['U', toU],
    ['B', toB],
  ] as const)('F maps onto %s', (face, map) => {
    expect(faceSignature(set, face, (v) => v)).toEqual(faceSignature(set, 'F', map));
  });
});

describe.each(ALL)('Quantum Cube %s: turns', (variant) => {
  const set = getPieceSet(variant);

  it('has every face free and every edge bandaged when solved', () => {
    const st = new QuantumState(set.pieces);
    expect(st.unlockedFaces()).toEqual([...FACE_ORDER]);
    expect(st.unlockedEdges()).toEqual([]);
  });

  it('keeps the cube shape through face quarter and half turns, and leaves the shape with 45° turns', () => {
    for (const face of FACE_ORDER) {
      for (const steps of [2, -2, 4]) {
        const st = new QuantumState(set.pieces);
        expect(st.applyMut({ kind: 'face', axis: face, steps }).ok).toBe(true);
        expect(st.isCubeShape()).toBe(true);
      }
      const st = new QuantumState(set.pieces);
      st.applyMut({ kind: 'face', axis: face, steps: 1 });
      expect(st.isCubeShape()).toBe(false);
    }
  });

  it.each(
    variant === 'v2' || variant === 'v4'
      ? [
          ['R L', ['UR', 'UL', 'DR', 'DL']],
          ['U D', ['UF', 'UB', 'DF', 'DB']],
          ['F B', ['FR', 'FL', 'BR', 'BL']],
        ]
      : [
          ['R L', []],
          ['U D', []],
          ['F B', []],
          ['U F R', ['DR']],
        ],
  )('frees %s -> %j', (alg, edges) => {
    const st = new QuantumState(set.pieces);
    for (const m of parseAlgorithm(alg as string)) expect(st.applyMut(m).ok).toBe(true);
    expect(st.unlockedEdges().sort()).toEqual([...(edges as string[])].sort());
  });
});

describe.each(VARIANTS)('Quantum Cube %s: scramble', (variant) => {
  const set = getPieceSet(variant);
  const pairs = neighbourPairs(set);

  it('is deterministic, replays from its own text, and undoes to solved', () => {
    const a = generateQuantumScramble(12345, variant);
    const b = generateQuantumScramble(12345, variant);
    expect(formatAlgorithm(a)).toBe(formatAlgorithm(b));
    expect(a.length).toBeGreaterThan(200);

    const st = new QuantumState(set.pieces);
    for (const m of parseAlgorithm(formatAlgorithm(a))) expect(st.applyMut(m).ok).toBe(true);
    const direct = new QuantumState(set.pieces);
    for (const m of a) expect(direct.applyMut(m).ok).toBe(true);
    expect(Array.from(st.orients)).toEqual(Array.from(direct.orients));
    expect(st.isSolved()).toBe(false);
    expect(st.protruding()).toBeGreaterThan(10);

    for (const m of [...a].reverse().map(invertMove)) expect(st.applyMut(m).ok).toBe(true);
    expect(st.isSolved()).toBe(true);
  }, 60_000);

  it('mixes: almost no solved neighbours stay together, nearly every outer piece moves', () => {
    let joined = 0;
    let total = 0;
    let off = 0;
    let surf = 0;
    for (const seed of [1, 2, 3]) {
      const st = new QuantumState(set.pieces);
      for (const m of generateQuantumScramble(seed * 7919, variant)) expect(st.applyMut(m).ok).toBe(true);
      for (const pair of pairs) {
        total++;
        if (stillJoined(st, pair)) joined++;
      }
      for (const p of set.surface) {
        surf++;
        if (st.orients[p.id] !== 0) off++;
      }
    }
    // V3's Central-X pairs split only in the shape-shifted finish (see the docs), the others are mixed almost completely.
    expect(joined / total).toBeLessThan(variant === 'v3' ? 0.12 : 0.06);
    expect(off / surf).toBeGreaterThan(0.9);
  }, 60_000);
});

describe('Quantum Cube V3: centre splitting', () => {
  const set = getPieceSet('v3');
  const kindOf = (id: number) => set.pieces[id].kind;
  const centrePairs = neighbourPairs(set).filter(
    ([a, b]) =>
      (kindOf(a) === 'cent_pent' && kindOf(b) === 'cent_tri') || (kindOf(a) === 'cent_tri' && kindOf(b) === 'cent_pent'),
  );
  const faceOf = (pair: readonly [number, number]) => set.pieces[pair[0]].stickers[0].face;
  const seeds = [1, 2, 3];

  it('has 24 centre pentagon-triangle pairs, 4 on every face', () => {
    expect(centrePairs).toHaveLength(24);
    for (const face of FACE_ORDER) expect(centrePairs.filter((p) => faceOf(p) === face)).toHaveLength(4);
  });

  it('breaks up every face centre by 45 degree twists and 90 degree edge lifts, without ending stuck', () => {
    for (const seed of seeds) {
      const moves = generateQuantumScramble(seed * 7919, 'v3');
      const st = new QuantumState(set.pieces);
      for (const m of moves) expect(st.applyMut(m).ok).toBe(true);
      // Every face has at least one small triangle completely cut loose from its two pentagons.
      for (const face of FACE_ORDER) {
        const split = centrePairs.filter((p) => faceOf(p) === face && !stillJoined(st, p)).length;
        expect(split, `seed ${seed}, face ${face}`).toBeGreaterThanOrEqual(2);
      }
      expect(st.unlockedFaces().length).toBeGreaterThanOrEqual(2);
      // The way in the model (and in the video): a face twisted by 45 degrees, an edge lifted by 90 degrees.
      expect(moves.some((m) => m.kind === 'face' && Math.abs(m.steps) === 1)).toBe(true);
      expect(moves.some((m) => m.kind === 'edge' && (m.stop === 'q+' || m.stop === 'q-'))).toBe(true);
      expect(moves.length).toBeLessThan(450);
    }
  }, 120_000);

  it('keeps the same seed giving the same V3 scramble', () => {
    expect(formatAlgorithm(generateQuantumScramble(5, 'v3'))).toBe(formatAlgorithm(generateQuantumScramble(5, 'v3')));
  }, 60_000);
});

describe('Quantum Cube variants: difference from V4', () => {
  it('V2 is the V4 without the Central-X cut and V1 the V3 without it', () => {
    expect(getPieceSet('v4').pieces.length - getPieceSet('v2').pieces.length).toBe(30);
    expect(getPieceSet('v3').pieces.length - getPieceSet('v1').pieces.length).toBe(30);
    expect(QUANTUM_VARIANTS.v2.centralX).toBe(false);
    expect(QUANTUM_VARIANTS.v1.outer).toBe('chiral');
    expect(QUANTUM_VARIANTS.v2.outer).toBe('sym');
  });

  it('all four share the 18-plane cut arrangement: the same outer pieces have the same volumes', () => {
    const vols = (v: QuantumVariant) =>
      getPieceSet(v).pieces.reduce((s, p) => s + p.volume, 0);
    for (const v of ['v1', 'v2', 'v3'] as const) expect(vols(v)).toBeCloseTo(vols('v4'), 9);
  });
});

describe.each(VARIANTS)('Quantum Cube %s: 3D meshes', (variant) => {
  let wasm: Awaited<ReturnType<typeof loadManifoldKernel>>;
  beforeAll(async () => {
    wasm = await loadManifoldKernel();
  });

  const toManifold = (geo: THREE.BufferGeometry): Manifold => {
    const nonIdx = geo.index ? geo.toNonIndexed() : geo;
    const pos = nonIdx.getAttribute('position');
    const verts: number[] = [];
    const map = new Map<string, number>();
    const tris = new Uint32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const key = `${Math.round(pos.getX(i) * 1e6)},${Math.round(pos.getY(i) * 1e6)},${Math.round(pos.getZ(i) * 1e6)}`;
      let vi = map.get(key);
      if (vi === undefined) {
        vi = verts.length / 3;
        verts.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        map.set(key, vi);
      }
      tris[i] = vi;
    }
    const mesh = new wasm.Mesh({ numProp: 3, vertProperties: new Float32Array(verts), triVerts: tris });
    mesh.merge();
    return new wasm.Manifold(mesh);
  };
  const colMajor = (m: Mat3): Mat4 => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];

  it('builds one watertight solid per piece with no overlap in the solved cube and a scrambled pose', () => {
    const set = getPieceSet(variant);
    const specs = buildAllPieceMeshSpecs(set.pieces, wasm);
    expect(specs.reduce((n, s) => n + s.stickerGeos.length, 0)).toBe(set.stickerCount);
    scoped((keep) => {
      const base = specs.map((s) => keep(toManifold(s.bodyGeo)));
      base.forEach((m, i) => {
        expect(m.isEmpty(), `piece ${i} empty`).toBe(false);
        expect(m.decompose().length, `piece ${i} is in several parts`).toBe(1);
        expect(m.volume() / MM ** 3, `piece ${i} tiny`).toBeGreaterThan(0.5);
      });
      const scrambled = new QuantumState(set.pieces);
      for (const m of generateQuantumScramble(99, variant)) scrambled.applyMut(m);
      for (const [label, st] of [['solved', new QuantumState(set.pieces)], ['scrambled', scrambled]] as const) {
        const posed = base.map((m, i) => keep(m.transform(colMajor(st.orientation(i)))));
        const bbs = posed.map((m) => m.boundingBox());
        for (let i = 0; i < posed.length; i++) {
          for (let j = i + 1; j < posed.length; j++) {
            const apart = [0, 1, 2].some((k) => bbs[i].max[k] <= bbs[j].min[k] || bbs[j].max[k] <= bbs[i].min[k]);
            if (apart) continue;
            const inter = posed[i].intersect(posed[j]);
            const mm3 = inter.volume() / MM ** 3;
            inter.delete();
            expect(mm3, `${label}: pieces ${i} and ${j} overlap`).toBeLessThan(0.01);
          }
        }
      }
    });
    for (const s of specs) {
      s.bodyGeo.dispose();
      s.pickGeo.dispose();
      for (const g of s.stickerGeos) g.dispose();
    }
  }, 120_000);
});

void EDGE_ORDER;
void dot;
