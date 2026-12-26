import { describe, expect, it } from 'vitest';
import { getCuboidSpec } from '../../src/cuboids/catalog';
import { FACE_NORMAL, FACES } from '../../src/cuboids/geometry';
import { buildCuboidModel } from '../../src/cuboids/model';
import { buildCuboidSceneAssets } from '../../src/cuboids/render/meshes';
import { buildCuboidGeometry } from '../../src/cuboids/render/pieces';

const REPRESENTATIVE_IDS = [
  '3x5x7-extended',
  '2x3x4',
  '2x3x5',
  '2x4x6',
  '2x2x3',
  '2x2x7',
  '3x3x5',
  '3x3x5-cubic',
  '3x3x9',
  '3x3x9-cubic',
  '3x3x9-ii',
  '3x3x11-ii',
  '3x3x17-i',
  '1x1x3',
  '1x3x3-super',
  '1x7x7',
  '4x4x2-camouflage',
  '5x5x3',
  '2x2x6-shifted',
  '3x3x2-camouflage',
  '3x3x5-shifted',
  '4x4x5-crazybad',
  '3x3x5-roadblock-v1',
  '3x3x7-roadblock-v2',
  '3x3x5-l-cube',
  '3x3x5-crossoid',
  '3x3x5-cross',
  '3x3x4-cubic',
  '1x1x4',
  '4x4x6-super',
] as const;

describe('cuboid procedural rounded-box & sticker meshes', () => {
  it('builds finite, unit-outward-normal bodies and strictly-inset stickers across all cuboid families', () => {
    for (const id of REPRESENTATIVE_IDS) {
      const model = buildCuboidModel(getCuboidSpec(id));
      const geo = buildCuboidGeometry(model, true);
      expect(geo.shapes.size, `${id} unique shapes`).toBeGreaterThan(0);

      for (const [key, shape] of geo.shapes) {
        const { positions, normals, indices } = shape.body;
        expect(positions.length, `${id} ${key} verts`).toBeGreaterThan(0);
        expect(indices.length % 3).toBe(0);

        for (let i = 0; i < positions.length; i += 3) {
          const px = positions[i];
          const py = positions[i + 1];
          const pz = positions[i + 2];
          const nx = normals[i];
          const ny = normals[i + 1];
          const nz = normals[i + 2];
          expect(Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz)).toBe(true);
          const nLen = Math.hypot(nx, ny, nz);
          expect(Math.abs(nLen - 1), `${id} ${key} unit normal`).toBeLessThan(1e-4);
          // Every rounded box vertex is strictly convex around origin => p · n > 0.
          expect(px * nx + py * ny + pz * nz, `${id} ${key} outward`).toBeGreaterThan(0);
        }

        // Verify stickers sit proud of each face and stay strictly inside the flat plateau.
        const [hx, hy, hz] = shape.halfBody;
        const r = Math.min(shape.cornerRadius, Math.min(hx, hy, hz) * 0.44);
        for (const face of FACES) {
          const st = shape.stickers[face];
          const n = FACE_NORMAL[face];
          const hn = Math.abs(n[0]) * hx + Math.abs(n[1]) * hy + Math.abs(n[2]) * hz;
          // Center vertex is index 0 -> sits at hn + lift.
          const topDepth = st.positions[0] * n[0] + st.positions[1] * n[1] + st.positions[2] * n[2];
          expect(topDepth, `${id} ${key} ${face} lift`).toBeGreaterThan(hn + 1e-4);

          // Every top-ring vertex lies strictly inside the flat plateau on the two tangent axes.
          const maxFlatX = hx - r;
          const maxFlatY = hy - r;
          const maxFlatZ = hz - r;
          // Top fan occupies first `m + 1` vertices (exact top depth).
          for (let v = 1; v < st.positions.length / 3; v++) {
            const vx = st.positions[v * 3];
            const vy = st.positions[v * 3 + 1];
            const vz = st.positions[v * 3 + 2];
            const depth = vx * n[0] + vy * n[1] + vz * n[2];
            if (Math.abs(depth - topDepth) > 1e-5) continue;
            if (n[0] === 0) expect(Math.abs(vx), `${id} ${key} ${face} flatX`).toBeLessThan(maxFlatX + 1e-5);
            if (n[1] === 0) expect(Math.abs(vy), `${id} ${key} ${face} flatY`).toBeLessThan(maxFlatY + 1e-5);
            if (n[2] === 0) expect(Math.abs(vz), `${id} ${key} ${face} flatZ`).toBeLessThan(maxFlatZ + 1e-5);
          }
        }
      }

      // Scene visuals build and dispose cleanly.
      const assets = buildCuboidSceneAssets(model, geo);
      expect(assets.visuals.length).toBe(model.pieces.length);
      assets.dispose();
    }
  });

  it('deduplicates Extended 3×5×7 pieces into 7 exact exterior shape signatures (including 3×3×3 corners)', () => {
    const model = buildCuboidModel(getCuboidSpec('3x5x7-extended'));
    const geo = buildCuboidGeometry(model, true);
    expect([...geo.shapes.keys()].sort()).toEqual([
      '2x2x6',
      '2x6x2',
      '2x6x6',
      '6x2x2',
      '6x2x6',
      '6x6x2',
      '6x6x6',
    ]);
  });
});
