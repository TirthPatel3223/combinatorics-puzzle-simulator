import { describe, expect, it } from 'vitest';
import { type Mat3, mat3Mul } from '../../src/puzzle/vec';
import { EDGE_MM, LOOK, MM } from '../../src/shuangfeiyan/config';
import { AXES } from '../../src/shuangfeiyan/geometry';
import { parseSequence, resolveMove } from '../../src/shuangfeiyan/notation';
import { PIECES, PIECE_COUNT, SHAPES } from '../../src/shuangfeiyan/pieces';
import { buildPlateauStickerCrossSection, buildShapeCsg, buildShapeSolid } from '../../src/shuangfeiyan/render/csg';
import { ShuangFeiYanModel, ShuangFeiYanState } from '../../src/shuangfeiyan/state';
import { loadManifoldKernel } from '../../src/render/manifold';
import { rotationByAngle } from '../../src/curvy/orient';

const MM3_PER_UNIT3 = Math.pow(EDGE_MM / 2, 3);

function toColMajor4x4(m: Mat3): [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number] {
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

describe('DaYan ShuangFeiYan CSG meshes and physical clearance', () => {
  it('builds watertight single-component filleted bodies and centered single-contour stickers for all 9 shapes', async () => {
    const wasm = await loadManifoldKernel();

    let stickerCount = 0;
    for (let s = 0; s < SHAPES.length; s++) {
      const manifold = buildShapeSolid(wasm, s);
      const sharp = buildShapeSolid(wasm, s, null);
      const parts = manifold.decompose();
      expect(parts.length).toBe(1);
      parts.forEach((p) => p.delete());
      expect(manifold.volume()).toBeGreaterThan(sharp.volume() * 0.65);
      sharp.delete();

      const built = buildShapeCsg(wasm, s);
      expect(built.body.positions.length).toBeGreaterThan(0);

      for (const f of SHAPES[s].faces) {
        const { plateau, sticker } = buildPlateauStickerCrossSection(manifold, f);
        const polys = sticker.toPolygons();
        const platPolys = plateau.toPolygons();
        expect(polys.length).toBe(1);
        expect(platPolys.length).toBeGreaterThanOrEqual(1);
        const mainPlat = platPolys.reduce((a, b) => (b.length > a.length ? b : a));
        expect(sticker.area() / (MM * MM)).toBeGreaterThan(2.0);
        // Every vertex of the sticker must stay cleanly inset from the piece's flat plastic edge.
        expect(minBoundaryMarginMm(polys[0], mainPlat)).toBeGreaterThan(LOOK.stickerInsetMm * 0.85);
        plateau.delete();
        sticker.delete();
        stickerCount++;
      }
      manifold.delete();
      expect(built.stickers.length).toBe(SHAPES[s].faces.length);
    }
    expect(stickerCount).toBeGreaterThan(0);
  }, 30000);

  it('has < 0.01 mm^3 pairwise piece overlap across solved, H 60 deg, cross-corner P, mid-turn sweeps, and scramble', async () => {
    const wasm = await loadManifoldKernel();

    const rawBodies = SHAPES.map((_, i) => buildShapeSolid(wasm, i, null));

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

    const model = new ShuangFeiYanModel();
    const st = ShuangFeiYanState.solved(model);
    expect(maxPairOverlapMm3(PIECES.map((_, i) => st.matrix(i)))).toBeLessThan(0.01);

    // Ufr (60 deg H turn) + mid-turn sweep check at 30 deg on Ufr
    const ufr30 = rotationByAngle(AXES[0], (30 * Math.PI) / 180);
    const movUfr = new Set(st.members(0));
    expect(maxPairOverlapMm3(PIECES.map((_, i) => (movUfr.has(i) ? mat3Mul(ufr30, st.matrix(i)) : st.matrix(i))))).toBeLessThan(0.01);

    const ufr = resolveMove(st, parseSequence('Ufr')[0])!;
    st.apply(ufr);
    expect(maxPairOverlapMm3(PIECES.map((_, i) => st.matrix(i)))).toBeLessThan(0.01);

    // Mid-turn sweep of Uf through turned Ufr cap (at +73 deg, halfway to +146.44 deg)
    const uf73 = rotationByAngle(AXES[4], (73 * Math.PI) / 180);
    const movUf = new Set(st.members(4));
    expect(maxPairOverlapMm3(PIECES.map((_, i) => (movUf.has(i) ? mat3Mul(uf73, st.matrix(i)) : st.matrix(i))))).toBeLessThan(0.01);

    const uf2 = resolveMove(st, parseSequence('Uf2')[0])!;
    st.apply(uf2);
    expect(maxPairOverlapMm3(PIECES.map((_, i) => st.matrix(i)))).toBeLessThan(0.01);

    // 10 more valid jumbled moves
    for (const seqStr of ["Ufr'", "Uf2'", "Rf", "Ubl", "Bu2", "Fu'"]) {
      const m = parseSequence(seqStr)[0];
      const t = resolveMove(st, m);
      if (t) st.apply(t);
    }
    expect(maxPairOverlapMm3(PIECES.map((_, i) => st.matrix(i)))).toBeLessThan(0.01);

    rawBodies.forEach((b) => b.delete());
  }, 60000);
});
