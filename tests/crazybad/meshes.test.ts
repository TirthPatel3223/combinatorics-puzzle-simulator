import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../src/puzzle/moves';
import { CUBIE_UNIT } from '../../src/crazybad/config';
import { FACE_NORMAL, FACES } from '../../src/crazybad/geometry';
import { PIECES } from '../../src/crazybad/model';
import { buildCrazyBadGeometry } from '../../src/crazybad/render/pieces';
import { generateScramble } from '../../src/crazybad/scramble';
import { CrazyBadState } from '../../src/crazybad/state';

describe('CrazyBad 4×4×5 rounded meshes & stickers', () => {
  const geo = buildCrazyBadGeometry(true);

  it('builds finite, unit-normal, outward-wound rounded cubie body within [-halfBody, +halfBody]^3', () => {
    const { positions, normals, indices } = geo.body;
    const { halfBody } = geo.dims;
    expect(positions.length).toBeGreaterThan(0);
    expect(normals.length).toBe(positions.length);
    expect(indices.length % 3).toBe(0);

    let maxCoord = 0;
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i];
      const y = positions[i + 1];
      const z = positions[i + 2];
      const nx = normals[i];
      const ny = normals[i + 1];
      const nz = normals[i + 2];
      expect(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)).toBe(true);
      expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 5);
      // Every normal points outward (positive dot with position on a centred convex rounded box).
      expect(x * nx + y * ny + z * nz).toBeGreaterThan(0);
      maxCoord = Math.max(maxCoord, Math.abs(x), Math.abs(y), Math.abs(z));
    }
    expect(maxCoord).toBeCloseTo(halfBody, 5);

    // Every triangle has positive outward signed area (consistent CCW winding).
    for (let t = 0; t < indices.length; t += 3) {
      const ia = indices[t] * 3;
      const ib = indices[t + 1] * 3;
      const ic = indices[t + 2] * 3;
      const ax = positions[ia], ay = positions[ia + 1], az = positions[ia + 2];
      const bx = positions[ib], by = positions[ib + 1], bz = positions[ib + 2];
      const cx = positions[ic], cy = positions[ic + 1], cz = positions[ic + 2];
      const abx = bx - ax, aby = by - ay, abz = bz - az;
      const acx = cx - ax, acy = cy - ay, acz = cz - az;
      const crossX = aby * acz - abz * acy;
      const crossY = abz * acx - abx * acz;
      const crossZ = abx * acy - aby * acx;
      const dotCenter = crossX * (ax + bx + cx) + crossY * (ay + by + cy) + crossZ * (az + bz + cz);
      expect(dotCenter).toBeGreaterThan(0);
    }
  });

  it('places every rounded sticker strictly inside the flat plastic plateau with positive margin', () => {
    const { halfBody, flatHalf, stickerHalf, stickerLift } = geo.dims;
    // The sticker (including its tiny bevel skirt) must sit well inside the flat plateau edge!
    expect(flatHalf - stickerHalf).toBeGreaterThan(0.01);

    for (const face of FACES) {
      const st = geo.stickers[face];
      const [fnx, fny, fnz] = FACE_NORMAL[face];
      expect(st.positions.length).toBeGreaterThan(0);
      let maxInPlane = 0;
      let maxDepth = -Infinity;
      for (let i = 0; i < st.positions.length; i += 3) {
        const x = st.positions[i];
        const y = st.positions[i + 1];
        const z = st.positions[i + 2];
        const depth = x * fnx + y * fny + z * fnz;
        maxDepth = Math.max(maxDepth, depth);
        // Tangential distance in the two in-plane axes
        const tx = Math.abs(fnx) > 0.5 ? 0 : Math.abs(x);
        const ty = Math.abs(fny) > 0.5 ? 0 : Math.abs(y);
        const tz = Math.abs(fnz) > 0.5 ? 0 : Math.abs(z);
        maxInPlane = Math.max(maxInPlane, tx, ty, tz);
      }
      expect(maxDepth).toBeCloseTo(halfBody + stickerLift, 5);
      expect(maxInPlane).toBeLessThan(flatHalf);
    }
  });

  it('keeps strict positive clearance between all 72 pieces at rest (solved & scrambled)', () => {
    const { halfBody } = geo.dims;
    const minCenterGap = 2 * halfBody; // pieces must stay separated by at least 2*halfBody along some axis

    const checkState = (st: CrazyBadState) => {
      const halfStep = CUBIE_UNIT * 0.5;
      for (let i = 0; i < PIECES.length; i++) {
        const pi = st.pos[i];
        for (let j = i + 1; j < PIECES.length; j++) {
          const pj = st.pos[j];
          const maxAxisDist = Math.max(
            Math.abs(pi[0] - pj[0]) * halfStep,
            Math.abs(pi[1] - pj[1]) * halfStep,
            Math.abs(pi[2] - pj[2]) * halfStep,
          );
          expect(maxAxisDist).toBeGreaterThan(minCenterGap + 1e-4);
        }
      }
    };

    checkState(CrazyBadState.solved());
    for (let seed = 1; seed <= 5; seed++) {
      const st = CrazyBadState.solved();
      st.applyAll(generateScramble(mulberry32(seed)));
      checkState(st);
    }
  });
});
