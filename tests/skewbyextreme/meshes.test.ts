import { beforeAll, describe, expect, it } from 'vitest';
import type { ManifoldToplevel } from 'manifold-3d';
import { CORE_R, LOOK, MM } from '../../src/skewbyextreme/config';
import { FACE_NORMAL } from '../../src/skewbyextreme/geometry';
import { buildModel } from '../../src/skewbyextreme/pieces';
import { type ShapeGeometry, buildShapeGeometry, defaultCsgOptions, loadManifold } from '../../src/skewbyextreme/render/csg';
import { shapeSurfaces } from '../../src/skewbyextreme/render/surfaces';
import { dot, type Vec3 } from '../../src/puzzle/vec';

const model = buildModel();
let geos: ShapeGeometry[];

beforeAll(async () => {
  const wasm: ManifoldToplevel = await loadManifold();
  geos = model.shapes.map((s) => buildShapeGeometry(wasm, s, defaultCsgOptions()));
}, 120_000);

describe('LimCube Skewby Copter Extreme meshes', () => {
  it('fill the cube outside the core exactly once', () => {
    const total = model.pieces.reduce((v, p) => v + geos[p.shape].volume, 0);
    const space = 8 - (4 / 3) * Math.PI * CORE_R ** 3;
    expect(total).toBeGreaterThan(space * 0.995);
    expect(total).toBeLessThan(space * 1.001);
  });

  it('give every sticker face one sticker', () => {
    model.shapes.forEach((s, i) => {
      expect(geos[i].stickers.map((x) => x.face).sort()).toEqual([...s.stickerFaces].sort());
      for (const st of geos[i].stickers) {
        // One simple polygon: a triangulation with n vertices has n - 2 triangles.
        expect(st.indices.length / 3, s.kind).toBe(st.positions.length / 3 - 2);
      }
    });
  });

  it('keep an even margin between every sticker and every cut', () => {
    const margin = LOOK.stickerInsetMm * MM;
    model.shapes.forEach((shape, i) => {
      // Cut surfaces at their true place (no gap); negative inside the piece. Entry 0 is the cube.
      const { surfaces, byConstraint } = shapeSurfaces(shape, 0);
      const cuts = byConstraint.slice(1, 1 + shape.region.bounds.length).flat();
      for (const sticker of geos[i].stickers) {
        const n = FACE_NORMAL[sticker.face];
        const closest = cuts.map(() => Infinity);
        for (let k = 0; k < sticker.positions.length; k += 3) {
          const raw: Vec3 = [sticker.positions[k], sticker.positions[k + 1], sticker.positions[k + 2]];
          const lift = dot(raw, n) - 1;
          const p: Vec3 = [raw[0] - lift * n[0], raw[1] - lift * n[1], raw[2] - lift * n[2]];
          cuts.forEach((c, j) => {
            const inside = -surfaces[c].g(p);
            // The distance measured within the face is at least the distance to the surface.
            const g = surfaces[c].n(p);
            const flat = Math.sqrt(Math.max(0.05, 1 - dot(g, n) ** 2));
            closest[j] = Math.min(closest[j], inside / flat);
          });
        }
        // The corner's face is only about a millimetre across, so its sticker keeps a smaller margin.
        const need = shape.kind === 'corner' ? margin * 0.4 : margin * 0.9;
        expect(Math.min(...closest), `${shape.kind} ${sticker.face}`).toBeGreaterThan(need);
      }
    });
  });

  it('have finite unit normals and no vertex inside the core', () => {
    for (const g of geos) {
      const { positions, normals } = g.body;
      for (let k = 0; k < positions.length; k += 3) {
        expect(Math.hypot(positions[k], positions[k + 1], positions[k + 2])).toBeGreaterThan(CORE_R - 1e-4);
        expect(Math.hypot(normals[k], normals[k + 1], normals[k + 2])).toBeCloseTo(1, 4);
      }
    }
  });
});
