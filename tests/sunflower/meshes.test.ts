import { describe, expect, it } from 'vitest';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';
import { EDGE_MM, LOOK, MM } from '../../src/sunflower/config';
import { AXES } from '../../src/sunflower/geometry';
import { parseSequence, resolveMove } from '../../src/sunflower/notation';
import { PIECES, PIECE_COUNT, SHAPES } from '../../src/sunflower/pieces';
import { buildPlateauStickerCrossSection, buildShapeCsg, buildShapeSolid } from '../../src/sunflower/render/csg';
import { SunflowerModel, SunflowerState } from '../../src/sunflower/state';
import { loadManifoldKernel } from '../../src/render/manifold';
import { rotationByAngle } from '../../src/curvy/orient';

const MM3_PER_UNIT3 = Math.pow(EDGE_MM / 2, 3);

function toColMajor4x4(
  m: Mat3,
): [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number] {
  return [
    m[0], m[3], m[6], 0,
    m[1], m[4], m[7], 0,
    m[2], m[5], m[8], 0,
    0, 0, 0, 1,
  ];
}

function minBoundaryMarginMm(innerPoly: readonly [number, number][], outerPoly: readonly [number, number][]): number {
  let minD = Infinity;
  const n = outerPoly.length;
  for (const [px, py] of innerPoly) {
    for (let i = 0; i < n; i++) {
      const [ax, ay] = outerPoly[i];
      const [bx, by] = outerPoly[(i + 1) % n];
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
      const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      if (d < minD) minD = d;
    }
  }
  return minD / MM;
}

describe('LanLan Sunflower Cube CSG meshes and physical clearance', () => {
  it('builds watertight single-component filleted bodies and centered single-contour stickers for all 5 shapes', async () => {
    const wasm = await loadManifoldKernel();

    let stickerCount = 0;
    for (let s = 0; s < SHAPES.length; s++) {
      const manifold = buildShapeSolid(wasm, s);
      const sharp = buildShapeSolid(wasm, s, null);
      const parts = manifold.decompose();
      expect(parts.length, `shape=${s} (${SHAPES[s].name})`).toBe(1);
      parts.forEach((p) => p.delete());
      expect(manifold.volume()).toBeGreaterThan(sharp.volume() * 0.65);
      sharp.delete();

      const built = buildShapeCsg(wasm, s);
      expect(built.body.positions.length).toBeGreaterThan(0);

      for (const f of SHAPES[s].faces) {
        const { plateau, sticker } = buildPlateauStickerCrossSection(manifold, f);
        const polys = sticker.toPolygons();
        const platPolys = plateau.toPolygons();
        expect(polys.length, `shape=${s} (${SHAPES[s].name}) face=${f}`).toBe(1);
        expect(platPolys.length).toBeGreaterThanOrEqual(1);
        const mainPlat = platPolys.reduce((a, b) => (b.length > a.length ? b : a));
        expect(sticker.area() / (MM * MM)).toBeGreaterThan(2.0);
        expect(minBoundaryMarginMm(polys[0], mainPlat)).toBeGreaterThan(LOOK.stickerInsetMm * 0.85);
        plateau.delete();
        sticker.delete();
        stickerCount++;
      }
      manifold.delete();
      expect(built.stickers.length).toBe(SHAPES[s].faces.length);
    }
    expect(stickerCount).toBe(11);
  }, 30000);

  it('has < 0.01 mm^3 pairwise piece overlap across solved, shallow, deep, mid-turn sweeps, and jumble', async () => {
    const wasm = await loadManifoldKernel();

    const rawBodies = SHAPES.map((_, i) => buildShapeSolid(wasm, i));

    const maxPairOverlapMm3 = (matrices: readonly Mat3[]): number => {
      const placed = PIECES.map((p, i) => rawBodies[p.shape].transform(toColMajor4x4(matrices[i])));
      const bbs = placed.map((m) => m.boundingBox());
      let worst = 0;
      for (let i = 0; i < PIECE_COUNT; i++) {
        for (let j = i + 1; j < PIECE_COUNT; j++) {
          const a = bbs[i];
          const b = bbs[j];
          if (
            a.max[0] < b.min[0] || b.max[0] < a.min[0] ||
            a.max[1] < b.min[1] || b.max[1] < a.min[1] ||
            a.max[2] < b.min[2] || b.max[2] < a.min[2]
          ) {
            continue;
          }
          const ov = placed[i].intersect(placed[j]);
          const vol = ov.volume() * MM3_PER_UNIT3;
          ov.delete();
          if (vol > worst) worst = vol;
        }
      }
      placed.forEach((m) => m.delete());
      return worst;
    };

    const model = new SunflowerModel();
    const st = SunflowerState.solved(model);
    expect(maxPairOverlapMm3(PIECES.map((_, i) => st.matrix(i)))).toBeLessThan(0.01);

    // Mid-turn sweep of UFR (30 deg shallow)
    const ufr30 = rotationByAngle(AXES[0], (-30 * Math.PI) / 180);
    const movUfr = new Set(st.members(0));
    expect(
      maxPairOverlapMm3(PIECES.map((_, i) => (movUfr.has(i) ? mat3Mul(ufr30, st.matrix(i)) : st.matrix(i)))),
    ).toBeLessThan(0.01);

    // Execute shallow UFR (~62.8 deg CW, frees FRU)
    const ufr = resolveMove(st, parseSequence('UFR')[0])!;
    st.apply(ufr);
    expect(maxPairOverlapMm3(PIECES.map((_, i) => st.matrix(i)))).toBeLessThan(0.01);

    // Mid-turn sweep of FRU (74 deg CW, halfway through UFR cap)
    const fru74 = rotationByAngle(AXES[8], (-74 * Math.PI) / 180);
    const movFru = new Set(st.members(8));
    expect(
      maxPairOverlapMm3(PIECES.map((_, i) => (movFru.has(i) ? mat3Mul(fru74, st.matrix(i)) : st.matrix(i)))),
    ).toBeLessThan(0.01);

    // Complete FRU2 (~148.6 deg CW)
    const fru2 = resolveMove(st, parseSequence('FRU2')[0])!;
    st.apply(fru2);
    expect(maxPairOverlapMm3(PIECES.map((_, i) => st.matrix(i)))).toBeLessThan(0.01);

    // Additional jumbled moves
    for (const seqStr of ["UFR'", "UFL2", "URB'", "DRF2'", "BLU", "DLF2"]) {
      const m = parseSequence(seqStr)[0];
      const t = resolveMove(st, m);
      if (t) st.apply(t);
    }
    expect(maxPairOverlapMm3(PIECES.map((_, i) => st.matrix(i)))).toBeLessThan(0.01);

    rawBodies.forEach((b) => b.delete());
  }, 60000);
});
