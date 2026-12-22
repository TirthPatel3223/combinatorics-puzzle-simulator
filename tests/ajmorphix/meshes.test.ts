import { expect, it } from 'vitest';
import { BODY_BALLS } from '../../src/ajmorphix/body';
import { LOOK } from '../../src/ajmorphix/config';
import { CUT_SPHERES } from '../../src/ajmorphix/geometry';
import { PIECES, SHAPES } from '../../src/ajmorphix/pieces';
import { buildShapeCsg, buildShapeSolid } from '../../src/ajmorphix/render/csg';
import { type Vec3, add, dot, length, normalize, scale, sub } from '../../src/puzzle/vec';
import { stickerOutlines } from '../../src/ajmorphix/render/outline';
import { bodyDistance, bodyNormal, roundedBodyMesh } from '../../src/ajmorphix/render/roundedBody';
import { loadManifoldKernel } from '../../src/render/manifold';

const wasm = await loadManifoldKernel();

it('makes one solid with every sticker for each shape', () => {
  SHAPES.forEach((s, i) => {
    const solid = buildShapeSolid(wasm, i);
    const parts = solid.decompose();
    expect(parts.length, s.name).toBe(1);
    expect(buildShapeCsg(wasm, i).stickers.map((x) => x.face), s.name).toEqual(s.faces);
    [...parts, solid].forEach((m) => m.delete());
  });
}, 60_000);

const mm = 2 / 60;
const MARGINS = { cut: LOOK.stickerCutMarginMm * mm, ridge: LOOK.stickerRidgeMarginMm * mm, corner: LOOK.stickerCornerMm * mm, step: 0.3 * mm };

it('rounds the ridges into one exact surface with the stickers on its domes', () => {
  const { vertProperties: v, triVerts } = roundedBodyMesh();
  const m = new wasm.Manifold(new wasm.Mesh({ numProp: 3, vertProperties: v, triVerts }));
  expect(m.status()).toBe('NoError');
  expect(m.volume()).toBeGreaterThan(0);
  m.delete();
  for (let k = 0; k < v.length; k += 3) {
    const p: Vec3 = [v[k], v[k + 1], v[k + 2]];
    expect(Math.abs(bodyDistance(p))).toBeLessThan(1e-6);
    // The normal is the direction in which the distance grows.
    expect(bodyDistance(add(p, scale(bodyNormal(p), 0.01)))).toBeCloseTo(0.01, 5);
  }
  SHAPES.forEach((s) =>
    s.faces.forEach((face) => {
      const { center: c, radius: R } = BODY_BALLS[face];
      for (const d of stickerOutlines(s, face, MARGINS).flat()) expect(Math.abs(bodyDistance(add(c, scale(d, R))))).toBeLessThan(1e-6);
    }),
  );
});

it('gives every sticker a smooth border: no kinks, no wobble', () => {
  SHAPES.forEach((s) =>
    s.faces.forEach((face) => {
      const loops = stickerOutlines(s, face, MARGINS);
      expect(loops, s.name).toHaveLength(s.name === 'frame' ? 3 : 1);
      for (const loop of loops) {
        // Drop the doubled points where an arc and a corner meet.
        const pts = loop.filter((p, i) => length(sub(p, loop[(i + 1) % loop.length])) > 1e-9);
        pts.forEach((p, i) => {
          const a = sub(p, pts[(i + pts.length - 1) % pts.length]);
          const b = sub(pts[(i + 1) % pts.length], p);
          const bend = (Math.acos(Math.min(1, dot(normalize(a), normalize(b)))) * 180) / Math.PI;
          expect(bend, `${s.name} on ${face}`).toBeLessThan(9);
        });
      }
    }),
  );
});

it('keeps the same margin along the whole border', () => {
  SHAPES.forEach((s) =>
    s.faces.forEach((face) => {
      const { center: c, radius: R } = BODY_BALLS[face];
      // Distance along the dome from a direction to where a ball's surface crosses it.
      const gap = (d: Vec3, center: Vec3, radius: number) => {
        const v = sub(center, c);
        const l = length(v);
        return (R * Math.abs(Math.acos(dot(d, v) / l) - Math.acos((R * R + l * l - radius * radius) / (2 * R * l)))) / mm;
      };
      let onMargin = 0;
      let all = 0;
      for (const d of stickerOutlines(s, face, MARGINS).flat()) {
        const cut = Math.min(...[...s.inside, ...s.outside].map((k) => gap(d, CUT_SPHERES[k].center, CUT_SPHERES[k].radius)));
        const ridge = Math.min(...BODY_BALLS.flatMap((b, f) => (f === face ? [] : [gap(d, b.center, b.radius)])));
        expect(cut, s.name).toBeGreaterThan(LOOK.stickerCutMarginMm - 1e-6);
        expect(ridge, s.name).toBeGreaterThan(LOOK.stickerRidgeMarginMm - 1e-6);
        all++;
        if (cut < LOOK.stickerCutMarginMm + 1e-6 || ridge < LOOK.stickerRidgeMarginMm + 1e-6) onMargin++;
      }
      // The rest is rounded corners: nearly half the points on the smallest triangles.
      expect(onMargin / all, s.name).toBeGreaterThan(0.5);
    }),
  );
});

it('keeps neighbouring pieces apart', () => {
  // One disc and the frame, sharp-edged: every pair that could touch, up to symmetry.
  const place = (id: number) => {
    const m = PIECES[id].orientation;
    const s = buildShapeSolid(wasm, PIECES[id].shape, null);
    const t = s.transform([m[0], m[3], m[6], 0, m[1], m[4], m[7], 0, m[2], m[5], m[8], 0, 0, 0, 0, 1]);
    s.delete();
    return t;
  };
  const solids = PIECES.map((_, id) => place(id));
  let worst = 0;
  const firsts = SHAPES.map((_, i) => PIECES.findIndex((p) => p.shape === i));
  for (const a of firsts) {
    solids.forEach((b, j) => {
      if (j === a) return;
      const x = solids[a].intersect(b);
      worst = Math.max(worst, x.volume());
      x.delete();
    });
  }
  solids.forEach((s) => s.delete());
  // 30 mm to the unit.
  expect(worst * 27000).toBeLessThan(0.01);
}, 60_000);
