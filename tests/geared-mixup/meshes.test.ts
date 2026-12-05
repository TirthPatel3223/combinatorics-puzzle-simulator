import type { Manifold, Mat4 } from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { MM } from '../../src/geared-mixup/config';
import { FACE_NORMAL, RADIAL_SLOTS } from '../../src/geared-mixup/geometry';
import { PIECES } from '../../src/geared-mixup/model';
import { GEAR_SPIN_PER_QUARTER, QUARTER, RING_RATIO } from '../../src/geared-mixup/moves';
import {
  buildGearedMixupGeometry,
  buildMixupProtos,
  buildMixupSolids,
  defaultFillet,
  roundedSolid,
} from '../../src/geared-mixup/render/pieces';
import { generateScramble } from '../../src/geared-mixup/scramble';
import { GearedMixupState } from '../../src/geared-mixup/state';
import { mulberry32 } from '../../src/puzzle/moves';
import { type Mat3, axisAngleMat3, mat3Mul } from '../../src/puzzle/vec';
import { loadManifoldKernel, scoped } from '../../src/render/manifold';

let wasm: Awaited<ReturnType<typeof loadManifoldKernel>>;

beforeAll(async () => {
  wasm = await loadManifoldKernel();
}, 60_000);

function toMat4(m: Mat3): Mat4 {
  return [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1];
}

function checkZeroOverlap(solids: readonly Manifold[], label: string): void {
  const bbs = solids.map((s) => s.boundingBox());
  let worstMm3 = 0;
  let pair = '';
  for (let i = 0; i < solids.length; i++) {
    for (let j = i + 1; j < solids.length; j++) {
      const a = bbs[i];
      const b = bbs[j];
      if (
        a.max[0] < b.min[0] ||
        b.max[0] < a.min[0] ||
        a.max[1] < b.min[1] ||
        b.max[1] < a.min[1] ||
        a.max[2] < b.min[2] ||
        b.max[2] < a.min[2]
      ) {
        continue;
      }
      const inter = solids[i].intersect(solids[j]);
      const vMm3 = inter.volume() / MM ** 3;
      inter.delete();
      if (vMm3 > worstMm3) {
        worstMm3 = vMm3;
        pair = `${i} vs ${j}`;
      }
    }
  }
  expect(worstMm3, `${label} worst overlap (${pair}) mm³`).toBeLessThan(0.01);
}

describe('Meffert\'s Mixup Gear Cube — 3D cone solids, rounded fillets, 78 stickers & zero overlap', () => {
  it('builds 3 single-component rounded prototypes with 78 outward-facing stickers and unit normals', () => {
    const t0 = performance.now();
    const geo = buildGearedMixupGeometry(wasm);
    expect(performance.now() - t0).toBeLessThan(20_000);

    expect(geo.corner.stickers).toHaveLength(6);
    expect(geo.centre.stickers).toHaveLength(1);
    expect(geo.edge.stickers).toHaveLength(2);
    // Each T-edge roof sticker must remain a single continuous simple polygon (verts - tris === 2)
    for (const s of geo.edge.stickers) {
      expect(s.positions.length / 3 - s.indices.length / 3).toBe(2);
    }
    // 8×6 + 6×1 + 12×2 = 78 stickers (13 per face)!
    expect(8 * geo.corner.stickers.length + 6 * geo.centre.stickers.length + 12 * geo.edge.stickers.length).toBe(78);

    for (const kind of ['corner', 'centre', 'edge'] as const) {
      const g = geo[kind];
      expect(g.body.positions.length).toBe(g.body.normals.length);
      expect(g.body.indices.length % 3).toBe(0);
      expect(g.pick.indices.length).toBeGreaterThan(0);
      for (const s of g.stickers) {
        expect(s.indices.length).toBeGreaterThan(0);
        const P = s.positions;
        for (let t = 0; t < s.indices.length; t += 3) {
          const [a, b, c] = [s.indices[t], s.indices[t + 1], s.indices[t + 2]].map((v) => [
            P[3 * v],
            P[3 * v + 1],
            P[3 * v + 2],
          ]);
          const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
          const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
          const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
          expect(n[0] * s.normal[0] + n[1] * s.normal[1] + n[2] * s.normal[2], kind).toBeGreaterThanOrEqual(0);
        }
      }
    }

    // Verify sharp and rounded manifolds are single connected pieces with healthy volume retention
    scoped((keep) => {
      const protos = buildMixupProtos(wasm, keep);
      const fil = defaultFillet();
      for (const kind of ['corner', 'centre', 'edge'] as const) {
        const p = protos[kind];
        expect(p.sharp.status(), kind).toBe('NoError');
        expect(p.sharp.decompose().length, `sharp ${kind} connected`).toBe(1);
        const r = roundedSolid(p, fil);
        expect(r.status(), `rounded ${kind}`).toBe('NoError');
        expect(r.decompose().length, `rounded ${kind} connected`).toBe(1);
        expect(r.volume() / p.sharp.volume(), kind).toBeGreaterThan(0.95);
        expect(r.volume() / p.sharp.volume(), kind).toBeLessThanOrEqual(1 + 1e-9);
      }
    });
  }, 60_000);

  it('has ZERO pairwise solid overlap across all 27 bodies (solved, U, U R, and 4 seeded 20-move scrambles)', () => {
    scoped((keep) => {
      const s = buildMixupSolids(wasm, keep);
      const place = (st: GearedMixupState): Manifold[] => [
        s.core,
        ...PIECES.map((p) => {
          const proto = p.kind === 'corner' ? s.corner : p.kind === 'centre' ? s.centre : s.edge;
          return keep(proto.transform(toMat4(st.matrix(p.id))));
        }),
      ];

      checkZeroOverlap(place(GearedMixupState.solved()), 'solved');
      checkZeroOverlap(place(GearedMixupState.solved().applyAll([{ face: 'U', amount: 1 }])), 'after U (45° mixup)');
      checkZeroOverlap(
        place(
          GearedMixupState.solved().applyAll([
            { face: 'U', amount: 1 },
            { face: 'R', amount: 1 },
          ]),
        ),
        'after U R (rotated edge)',
      );

      const rng = mulberry32(2014);
      for (let i = 0; i < 4; i++) {
        const st = GearedMixupState.solved().applyAll(generateScramble(rng, 20));
        checkZeroOverlap(place(st), `scramble #${i}`);
      }
    });
  }, 120_000);

  it('has ZERO solid overlap throughout a continuous 90° U turn (16:4 gear meshing sweep)', () => {
    scoped((keep) => {
      const s = buildMixupSolids(wasm, keep);
      const st = GearedMixupState.solved();
      const { layer, ring } = st.movingParts('U');
      const inLayer = new Set(layer);
      const inRing = new Set(ring);
      const axis = FACE_NORMAL.U;

      for (const t of [0.15, 0.35, 0.5, 0.69, 0.85]) {
        const faceRot = axisAngleMat3(axis, QUARTER * t);
        const ringRot = axisAngleMat3(axis, QUARTER * RING_RATIO * t);
        const spinRot = axisAngleMat3([0, 0, 1], (Math.PI / 2) * GEAR_SPIN_PER_QUARTER * t);
        const bodies: Manifold[] = [s.core];
        for (const p of PIECES) {
          const proto = p.kind === 'corner' ? s.corner : p.kind === 'centre' ? s.centre : s.edge;
          let m = st.matrix(p.id);
          if (inLayer.has(p.id)) m = mat3Mul(faceRot, m);
          else if (inRing.has(p.id)) m = mat3Mul(ringRot, mat3Mul(m, spinRot));
          bodies.push(keep(proto.transform(toMat4(m))));
        }
        checkZeroOverlap(bodies, `mid-turn U at t=${t}`);
      }
      // Sanity: radial slots count stays 18
      expect(RADIAL_SLOTS).toHaveLength(18);
    });
  }, 120_000);
});
