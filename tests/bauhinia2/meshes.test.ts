import { expect, it } from 'vitest';
import { LOOK, MM } from '../../src/bauhinia2/config';
import { NEIGHBOURS } from '../../src/bauhinia2/geometry';
import { PIECES, SHAPES } from '../../src/bauhinia2/pieces';
import { bodyDistance, bodyNormal, faceFrame, roundedDodecahedron } from '../../src/bauhinia2/render/body';
import { buildShapeCsg, buildShapeSolid } from '../../src/bauhinia2/render/csg';
import { capOnFace, ridgesOf, stickerOutlines } from '../../src/bauhinia2/render/outline';
import { SHAPE_SAMPLES } from '../../src/bauhinia2/samples';
import { BauhiniaState } from '../../src/bauhinia2/state';
import { type Mat3, type Vec3, add, axisAngleMat3, length, mat3Mul, scale, sub } from '../../src/puzzle/vec';
import { AXES } from '../../src/bauhinia2/geometry';
import { loadManifoldKernel } from '../../src/render/manifold';

const wasm = await loadManifoldKernel();
const margin = LOOK.stickerMarginMm * MM;
const corner = LOOK.stickerCornerMm * MM;

it('makes one solid with every sticker for each shape', () => {
  SHAPES.forEach((s, i) => {
    const solid = buildShapeSolid(wasm, i);
    const parts = solid.decompose();
    expect(parts.length, s.name).toBe(1);
    expect(solid.volume(), s.name).toBeGreaterThan(0.005);
    expect(buildShapeCsg(wasm, i).stickers.map((x) => x.face), s.name).toEqual(s.faces);
    [...parts, solid].forEach((m) => m.delete());
  });
}, 60_000);

it('rounds the ridges into one exact surface', () => {
  const m = roundedDodecahedron(wasm);
  expect(m.status()).toBe('NoError');
  const { vertProperties: v, numProp } = m.getMesh();
  for (let k = 0; k < v.length; k += numProp) {
    const p: Vec3 = [v[k], v[k + 1], v[k + 2]];
    expect(Math.abs(bodyDistance(p))).toBeLessThan(1e-6);
    expect(bodyDistance(add(p, scale(bodyNormal(p), 0.01)))).toBeCloseTo(0.01, 5);
  }
  m.delete();
});

it('gives every sticker one border, the same distance from every edge of its piece', () => {
  SHAPES.forEach((s) =>
    s.faces.forEach((face) => {
      const loops = stickerOutlines(wasm, s, face, margin, corner);
      expect(loops, s.name).toHaveLength(1);
      let onMargin = 0;
      const touched = new Set<string>();
      for (const [x, y] of loops[0]) {
        const gaps: [string, number][] = ridgesOf(face).map((r, i) => [`ridge${i}`, r.d - r.m[0] * x - r.m[1] * y]);
        for (const k of [...s.inside, ...s.outside]) {
          const c = capOnFace(k, face);
          if (c) gaps.push([`cap${k}`, Math.abs(c.r - Math.hypot(x - c.c[0], y - c.c[1]))]);
        }
        gaps.sort((a, b) => a[1] - b[1]);
        expect(gaps[0][1], s.name).toBeGreaterThan(margin - 1e-4);
        if (gaps[0][1] < margin + 1e-4) {
          onMargin++;
          touched.add(gaps[0][0]);
        }
      }
      expect(onMargin / loops[0].length, s.name).toBeGreaterThan(0.4);
      // It runs along every side the piece has on that face.
      expect(touched.size, s.name).toBe({ corner: 3, edge: 3, petal: 5, triangle: 3, centre: 5 }[s.name]);
      // It stays on the flat of the plastic, clear of the rounded ridge.
      const { u, w, n } = faceFrame(face);
      for (const [x, y] of loops[0]) expect(Math.abs(bodyDistance(add(n, add(scale(u, x), scale(w, y)))))).toBeLessThan(1e-6);
    }),
  );
});

const solids = SHAPES.map((_, i) => buildShapeSolid(wasm, i));
const mat4 = (m: Mat3) => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1] as Parameters<(typeof solids)[0]['transform']>[0];

/** The largest overlap, in cubic millimetres, between any two pieces placed by the matrices. */
function worstOverlap(at: readonly Mat3[], ids: readonly number[]): number {
  const placed = ids.map((i) => solids[PIECES[i].shape].transform(mat4(at[i])));
  const middle = ids.map((i) => {
    const m = at[i];
    const c = SHAPE_SAMPLES[PIECES[i].shape].center;
    return [m[0] * c[0] + m[1] * c[1] + m[2] * c[2], m[3] * c[0] + m[4] * c[1] + m[5] * c[2], m[6] * c[0] + m[7] * c[1] + m[8] * c[2]] as Vec3;
  });
  let worst = 0;
  for (let a = 0; a < ids.length; a++) {
    for (let b = a + 1; b < ids.length; b++) {
      const reach = SHAPE_SAMPLES[PIECES[ids[a]].shape].radius + SHAPE_SAMPLES[PIECES[ids[b]].shape].radius;
      if (length(sub(middle[a], middle[b])) > reach) continue;
      const x = placed[a].intersect(placed[b]);
      worst = Math.max(worst, x.volume() / MM ** 3);
      x.delete();
    }
  }
  placed.forEach((m) => m.delete());
  return worst;
}

it('keeps the pieces apart: solved, part way through a turn, and jumbled', () => {
  const s = BauhiniaState.solved();
  // One cap and everything touching it.
  const near = PIECES.flatMap((_, i) => ([0, ...NEIGHBOURS[0].slice(0, 4)].some((k) => s.members(k).includes(i)) ? [i] : []));
  const at = () => PIECES.map((_, i) => s.matrix(i));
  expect(worstOverlap(at(), near)).toBeLessThan(0.01);
  const part = (k: number, angle: number) => {
    const moving = new Set(s.members(k));
    const r = axisAngleMat3(AXES[k], angle);
    return PIECES.map((_, i) => (moving.has(i) ? mat3Mul(r, s.matrix(i)) : s.matrix(i)));
  };
  expect(worstOverlap(part(0, 0.4), near)).toBeLessThan(0.01);
  s.apply(s.stops(0)[0].turn);
  expect(worstOverlap(at(), near)).toBeLessThan(0.01);
  const next = NEIGHBOURS[0].find((k) => s.canTurn(k))!;
  expect(worstOverlap(part(next, 0.7), near)).toBeLessThan(0.01);
}, 120_000);
