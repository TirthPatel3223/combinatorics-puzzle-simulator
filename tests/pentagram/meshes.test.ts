import * as THREE from 'three';
import { expect, it } from 'vitest';
import { FACES, adjacent } from '../../src/megaminx/geometry';
import { CUT_DEPTH, LOOK, MM } from '../../src/pentagram/config';
import { AXES } from '../../src/pentagram/geometry';
import { ALL_PIECES, SHAPES } from '../../src/pentagram/pieces';
import { EDGE_ROUND, FLAT_BORDER, RIM_MARGIN, bodyGeometry, buildPieceVisuals, coreGeometry, stickerOutline } from '../../src/pentagram/render/meshes';
import { PentagramState } from '../../src/pentagram/state';
import { type Vec3, dot, mat3Vec } from '../../src/puzzle/vec';

const points = (g: THREE.BufferGeometry): Vec3[] => {
  const a = g.getAttribute('position');
  return Array.from({ length: a.count }, (_, i) => [a.getX(i), a.getY(i), a.getZ(i)] as Vec3);
};

it('keeps every body inside its own cell, half the gap clear of every cut', () => {
  // So two pieces can only meet if their cells overlap, and cells never do: legal turns are planes sliding on planes.
  const half = (LOOK.gapMm / 2) * MM;
  SHAPES.forEach((s) => {
    const body = points(bodyGeometry(s));
    expect(body.length).toBeGreaterThan(11);
    for (const p of body) {
      for (const f of FACES) expect(dot(f.n, p)).toBeLessThan(1 + 1e-6);
      AXES.forEach((a, k) => {
        const d = dot(a, p) - CUT_DEPTH;
        if (s.inside.includes(k)) expect(d, s.name).toBeGreaterThan(half - 1e-6);
        else expect(d, s.name).toBeLessThan(-half + 1e-6);
      });
    }
  });
  for (const p of points(coreGeometry())) for (const a of AXES) expect(dot(a, p)).toBeLessThan(CUT_DEPTH - half);
});

it('gives every sticker the same black border on every side', () => {
  const margin = LOOK.stickerMarginMm * MM;
  expect(RIM_MARGIN - EDGE_ROUND).toBeCloseTo(FLAT_BORDER, 12);
  expect(FLAT_BORDER / MM).toBeGreaterThan(0.3);
  // The visible border along a cut and along a ridge differ by less than 0.05 mm.
  expect(Math.abs(RIM_MARGIN - margin) / MM).toBeLessThan(0.05);
  for (const s of SHAPES) {
    for (const k of s.stickers) {
      const { points: outline } = stickerOutline(k)!;
      const n = FACES[k.face].n;
      const sides = k.polygon.map((a, i) => {
        const b = k.polygon[(i + 1) % k.polygon.length];
        const u = b.map((v, c) => v - a[c]) as unknown as Vec3;
        const m: Vec3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
        const l = Math.hypot(...m);
        const rim = FACES.some((g, f) => adjacent(f, k.face) && Math.abs(dot(g.n, a) - 1) < 1e-9 && Math.abs(dot(g.n, b) - 1) < 1e-9);
        const gap = Math.min(...outline.map((p) => dot(m, [p[0] - a[0], p[1] - a[1], p[2] - a[2]]) / l));
        return { gap, want: rim ? RIM_MARGIN : margin };
      });
      for (const { gap, want } of sides) expect(gap, s.name).toBeCloseTo(want, 6);
    }
  }
});

it('builds one body per piece and 192 stickers, and keeps jumbled pieces apart', () => {
  const { visuals } = buildPieceVisuals();
  expect(visuals).toHaveLength(ALL_PIECES.length);
  expect(visuals.reduce((n, v) => n + v.stickerMaterials.length, 0)).toBe(192);
  // Part way through a legal turn of a jumbled puzzle the two sides are still separated by the cut.
  const s = PentagramState.solved();
  s.apply(s.stops(0)[0].turn);
  const k = s.freeAxes().find((a) => dot(AXES[a], AXES[0]) > 0.3 && a !== 0)!;
  const moving = new Set(s.members(k));
  visuals.forEach((v, i) => {
    for (const p of points(v.body.geometry)) {
      const d = dot(mat3Vec(s.matrix(i), p), AXES[k]) - CUT_DEPTH;
      if (moving.has(i)) expect(d).toBeGreaterThan(0);
      else expect(d).toBeLessThan(0);
    }
  });
});
