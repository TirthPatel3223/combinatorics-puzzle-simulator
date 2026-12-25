import { expect, it } from 'vitest';
import { LOOK, MM } from '../../src/cloveroctahedron/config';
import { AXES, FACE_DIST, NEIGHBOURS } from '../../src/cloveroctahedron/geometry';
import { PIECES, SHAPES } from '../../src/cloveroctahedron/pieces';
import { bodyDistance, bodyNormal, faceFrame, roundedOctahedron } from '../../src/cloveroctahedron/render/body';
import { buildShapeCsg, buildShapeSolid } from '../../src/cloveroctahedron/render/csg';
import { conicOnFace, ridgesOf, stickerOutlines } from '../../src/cloveroctahedron/render/outline';
import { CloverOctState } from '../../src/cloveroctahedron/state';
import { type Mat3, type Vec3, add, axisAngleMat3, mat3Mul, scale } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';

const wasm = await loadManifoldKernel();
const margin = LOOK.stickerMarginMm * MM;
const corner = LOOK.stickerCornerMm * MM;

it('makes one solid with every sticker for each shape', () => {
  SHAPES.forEach((s, i) => {
    const solid = buildShapeSolid(wasm, i);
    const parts = solid.decompose();
    expect(parts.length, s.name).toBe(1);
    expect(solid.volume(), s.name).toBeGreaterThan(1e-4);
    expect(buildShapeCsg(wasm, i).stickers.map((x) => x.face), s.name).toEqual(s.faces);
    [...parts, solid].forEach((m) => m.delete());
  });
}, 60_000);

it('rounds the ridges into one exact surface', () => {
  const m = roundedOctahedron(wasm);
  expect(m.status()).toBe('NoError');
  const { vertProperties: v, numProp } = m.getMesh();
  for (let k = 0; k < v.length; k += numProp) {
    const p: Vec3 = [v[k], v[k + 1], v[k + 2]];
    expect(Math.abs(bodyDistance(p))).toBeLessThan(1e-6);
    expect(bodyDistance(add(p, scale(bodyNormal(p), 0.01)))).toBeCloseTo(0.01, 5);
  }
  m.delete();
});

/** Distance from a point to a closed polygon in the plane. */
function toLoop(loop: readonly (readonly [number, number])[], x: number, y: number): number {
  let best = Infinity;
  loop.forEach(([ax, ay], i) => {
    const [bx, by] = loop[(i + 1) % loop.length];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  });
  return best;
}

it('gives every sticker one border, the same distance from every edge of its piece', () => {
  SHAPES.forEach((s) =>
    s.faces.forEach((face) => {
      const loops = stickerOutlines(wasm, s, face, margin, corner);
      expect(loops, s.name).toHaveLength(1);
      const cuts = [...s.inside, ...s.outside].flatMap((a) => {
        const c = conicOnFace(a, face, 0);
        return c ? [c] : [];
      });
      const touched = new Set<string>();
      let onMargin = 0;
      const pts = loops[0].filter((_, i) => i % 3 === 0);
      for (const [x, y] of pts) {
        const gaps: [string, number][] = ridgesOf(face).map((r, i) => [`ridge${i}`, r.d - r.m[0] * x - r.m[1] * y]);
        cuts.forEach((c, i) => gaps.push([`cut${i}`, toLoop(c, x, y)]));
        gaps.sort((a, b) => a[1] - b[1]);
        expect(gaps[0][1], s.name).toBeGreaterThan(margin - 2e-4);
        if (gaps[0][1] < margin + 2e-4) {
          onMargin++;
          touched.add(gaps[0][0]);
        }
      }
      expect(onMargin / pts.length, s.name).toBeGreaterThan(0.3);
      // It runs along at least three sides of the piece.
      expect(touched.size, s.name).toBeGreaterThanOrEqual(3);
      // It stays on the flat of the plastic, clear of the rounded ridge.
      const { u, w, n } = faceFrame(face);
      for (const [x, y] of pts) expect(Math.abs(bodyDistance(add(scale(n, FACE_DIST), add(scale(u, x), scale(w, y)))))).toBeLessThan(1e-6);
    }),
  );
}, 60_000);

const solids = SHAPES.map((_, i) => buildShapeSolid(wasm, i));
const mat4 = (m: Mat3) => [m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1] as Parameters<(typeof solids)[0]['transform']>[0];

/** The largest overlap, in cubic millimetres, between any two pieces placed by the matrices (`pair` picks which to compare). */
function worstOverlap(at: readonly Mat3[], ids: readonly number[], pair: (a: number, b: number) => boolean = () => true): number {
  const placed = ids.map((i) => solids[PIECES[i].shape].transform(mat4(at[i])));
  const box = placed.map((m) => m.boundingBox());
  let worst = 0;
  for (let a = 0; a < ids.length; a++) {
    for (let b = a + 1; b < ids.length; b++) {
      if (!pair(ids[a], ids[b])) continue;
      if ([0, 1, 2].some((k) => box[a].min[k] > box[b].max[k] || box[b].min[k] > box[a].max[k])) continue;
      const x = placed[a].intersect(placed[b]);
      worst = Math.max(worst, x.volume() / MM ** 3);
      x.delete();
    }
  }
  placed.forEach((m) => m.delete());
  return worst;
}

/** A disc and the pieces of its neighbours. */
const near = (s: CloverOctState, k: number) => PIECES.flatMap((_, i) => ([k, ...NEIGHBOURS[k]].some((j) => s.members(j).includes(i)) ? [i] : []));
const at = (s: CloverOctState) => PIECES.map((_, i) => s.matrix(i));
/** Disc k part way through a turn: only what moves against what stays can touch. */
function midTurn(s: CloverOctState, k: number, angle: number): number {
  const moving = new Set(s.members(k));
  const r = axisAngleMat3(AXES[k], angle);
  const m = PIECES.map((_, i) => (moving.has(i) ? mat3Mul(r, s.matrix(i)) : s.matrix(i)));
  return worstOverlap(m, near(s, k), (a, b) => moving.has(a) !== moving.has(b));
}

it('keeps the pieces apart, solved and part way through a turn', () => {
  const s = CloverOctState.solved();
  expect(worstOverlap(at(s), near(s, 0).filter((i) => s.members(0).includes(i) || s.members(NEIGHBOURS[0][2]).includes(i)))).toBeLessThan(0.01);
  expect(midTurn(s, 0, 0.4)).toBeLessThan(0.01);
}, 120_000);

it('keeps the pieces apart when jumbled', () => {
  const s = CloverOctState.solved();
  s.apply(s.stops(0)[0].turn);
  const next = NEIGHBOURS[0].find((k) => s.canTurn(k))!;
  expect(midTurn(s, next, 0.7)).toBeLessThan(0.01);
}, 120_000);

it('blocks only what really collides: forcing a blocked disc drives solids into each other', () => {
  for (const stop of [0, 1]) {
    const s = CloverOctState.solved();
    s.apply(s.stops(0)[stop].turn);
    const blocked = NEIGHBOURS[0].filter((k) => !s.canTurn(k));
    expect(blocked.length).toBe(stop === 0 ? 3 : 2);
    for (const k of blocked) expect(midTurn(s, k, 0.2), `${stop} ${k}`).toBeGreaterThan(1);
  }
}, 120_000);
