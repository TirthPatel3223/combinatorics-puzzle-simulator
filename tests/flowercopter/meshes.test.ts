import { describe, expect, it } from 'vitest';
import { LOOK, MM } from '../../src/flowercopter/config';
import { AXES, AXIS_NAMES, CUT_SPHERES } from '../../src/flowercopter/geometry';
import { PIECES, SHAPES } from '../../src/flowercopter/pieces';
import { buildShapeCsg, buildShapeSolid } from '../../src/flowercopter/render/csg';
import { playSequence } from '../../src/flowercopter/scramble';
import { FlowerCopterModel, FlowerCopterState } from '../../src/flowercopter/state';
import type { Mat3 } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { buildPlateauStickerCrossSection } from '../../src/shuangfeiyan/render/csg';

function mat4FromMat3(m: Mat3): [
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
] {
  return [
    m[0], m[3], m[6], 0,
    m[1], m[4], m[7], 0,
    m[2], m[5], m[8], 0,
    0, 0, 0, 1,
  ];
}

function rotAxisMat4(ax: readonly [number, number, number], ang: number): [
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
] {
  const [x, y, z] = ax;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const t = 1 - c;
  const m00 = t * x * x + c, m01 = t * x * y - s * z, m02 = t * x * z + s * y;
  const m10 = t * x * y + s * z, m11 = t * y * y + c, m12 = t * y * z - s * x;
  const m20 = t * x * z - s * y, m21 = t * y * z + s * x, m22 = t * z * z + c;
  return [m00, m10, m20, 0, m01, m11, m21, 0, m02, m12, m22, 0, 0, 0, 0, 1];
}

describe('LanLan Flower Copter 3D CSG meshes', () => {
  it('builds 5 watertight single-component filleted solids and single-polygon stickers (120 total)', async () => {
    const wasm = await loadManifoldKernel();
    let stickerCount = 0;

    for (let i = 0; i < SHAPES.length; i++) {
      const sharp = buildShapeSolid(wasm, i, null);
      const filleted = buildShapeSolid(wasm, i);
      const parts = filleted.decompose();
      expect(parts.length, `${SHAPES[i].name} should be 1 connected manifold`).toBe(1);
      const vSharp = sharp.volume();
      const vFill = filleted.volume();
      expect(vFill).toBeGreaterThan(0);
      expect(vFill / vSharp, `${SHAPES[i].name} volume retention`).toBeGreaterThan(0.88);

      for (const face of SHAPES[i].faces) {
        const { sticker } = buildPlateauStickerCrossSection(
          filleted,
          face,
          LOOK.stickerInsetMm,
          LOOK.stickerCornerMm,
          MM,
        );
        expect(sticker.toPolygons().length, `${SHAPES[i].name} face ${face} single contour`).toBe(1);
        sticker.delete();
      }

      const csg = buildShapeCsg(wasm, i);
      expect(csg.stickers.length).toBe(SHAPES[i].faces.length);
      const countInCube = PIECES.filter((p) => p.shape === i).length;
      stickerCount += csg.stickers.length * countInCube;

      parts.forEach((p) => p.delete());
      sharp.delete();
      filleted.delete();
    }

    expect(stickerCount).toBe(120);
  }, 60_000);

  it('has < 0.01 mm^3 pairwise overlap at rest, mid-turn (corner & edge), and after jumbling', async () => {
    const wasm = await loadManifoldKernel();
    const shapes = SHAPES.map((_, i) => buildShapeSolid(wasm, i));
    const mm3PerUnit3 = (1 / MM) ** 3;
    const model = new FlowerCopterModel();
    const solved = FlowerCopterState.solved(model);
    const ufrIdx = AXIS_NAMES.indexOf('UFR');
    const dfIdx = AXIS_NAMES.indexOf('DF');
    void CUT_SPHERES;

    const evalState = (st: FlowerCopterState, extraAxis = -1, extraAngle = 0) => {
      const mov = extraAxis >= 0 ? new Set(st.members(extraAxis)) : new Set<number>();
      const rExtra = extraAxis >= 0 ? rotAxisMat4(AXES[extraAxis], extraAngle) : null;
      const placed = PIECES.map((p, idx) => {
        const m0 = shapes[p.shape].transform(mat4FromMat3(st.matrix(idx)));
        if (!rExtra || !mov.has(idx)) return m0;
        const m1 = m0.transform(rExtra);
        m0.delete();
        return m1;
      });
      let worst = 0;
      for (let i = 0; i < placed.length; i++) {
        const bi = placed[i].boundingBox();
        for (let j = i + 1; j < placed.length; j++) {
          const bj = placed[j].boundingBox();
          if (
            bi.max[0] < bj.min[0] || bj.max[0] < bi.min[0] ||
            bi.max[1] < bj.min[1] || bj.max[1] < bi.min[1] ||
            bi.max[2] < bj.min[2] || bj.max[2] < bi.min[2]
          ) continue;
          const inter = placed[i].intersect(placed[j]);
          const vol = inter.volume() * mm3PerUnit3;
          inter.delete();
          if (vol > worst) worst = vol;
        }
      }
      placed.forEach((m) => m.delete());
      return worst;
    };

    expect(evalState(solved)).toBeLessThan(0.01);
    expect(evalState(solved, ufrIdx, Math.PI / 3)).toBeLessThan(0.01);
    expect(evalState(solved, 0, Math.PI / 2)).toBeLessThan(0.01);

    // Vertex-midway UFR- then DF 90° mid-turn
    const midway = FlowerCopterState.solved(model);
    for (const t of playSequence(model, 'UFR-')) midway.apply(t);
    expect(evalState(midway, dfIdx, Math.PI / 2)).toBeLessThan(0.01);

    // Combined edge jumble + vertex-midway thorn state
    const jumbled = FlowerCopterState.solved(model);
    for (const t of playSequence(model, 'UFR- DF UFR+ UF+ UL UF-')) jumbled.apply(t);
    expect(evalState(jumbled)).toBeLessThan(0.01);

    shapes.forEach((s) => s.delete());
  }, 60_000);
});
