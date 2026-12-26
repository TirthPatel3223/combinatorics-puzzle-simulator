/**
 * Writes the app's own meshes (bodies and stickers as shown on the page) for layover.py, plus the stickers of
 * the same solid with every cut 3 % too deep and 3 % too shallow, to show that the layover tells them apart.
 *
 *   npx vitest run -c tools/tuttstarminx/vitest.config.ts export
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import type * as THREE from 'three';
import { it } from 'vitest';
import { type Vec3, dot, mat3Vec } from '../../src/puzzle/vec';
import { polyhedronFromPlanes } from '../../src/puzzle/polyhedron';
import { to3D } from '../../src/render/polygon2d';
import { CUT, MM } from '../../src/tuttstarminx/config';
import { FACE_DISTANCE, FACE_NORMALS, HEXAGONS, SOLID } from '../../src/tuttstarminx/geometry';
import { COLOURED, PIECES } from '../../src/tuttstarminx/pieces';
import { buildVisuals, faceColor, stickerOutline } from '../../src/tuttstarminx/render/meshes';
import { StarminxState } from '../../src/tuttstarminx/state';

const points = (g: THREE.BufferGeometry): Vec3[] => {
  const p = g.getAttribute('position');
  const seen = new Map<string, Vec3>();
  for (let i = 0; i < p.count; i++) {
    const v: Vec3 = [p.getX(i), p.getY(i), p.getZ(i)];
    seen.set(v.map((x) => x.toFixed(5)).join(), v);
  }
  return [...seen.values()];
};
const round = (v: Vec3) => v.map((x) => +x.toFixed(5));

/** The part of a convex polygon where side·(n·x - d) >= 0. */
function clip(poly: Vec3[], n: Vec3, d: number, side: number): Vec3[] {
  const out: Vec3[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const a = side * (dot(n, p) - d);
    const b = side * (dot(n, q) - d);
    if (a >= -1e-9) out.push(p);
    if ((a > 1e-9 && b < -1e-9) || (a < -1e-9 && b > 1e-9)) out.push([0, 1, 2].map((k) => p[k] + ((q[k] - p[k]) * a) / (a - b)) as unknown as Vec3);
  });
  return out;
}

/** Stickers of the solid cut at another depth, with the app's own borders. */
function stickersAt(cut: number): { face: number; kind: string; at: number[][] }[] {
  const out: { face: number; kind: string; at: number[][] }[] = [];
  const solid = polyhedronFromPlanes(SOLID)!;
  for (const f of solid.faces) {
    const n = f.plane.n;
    const face = FACE_NORMALS.findIndex((m) => dot(m, n) > 1 - 1e-9);
    let cells: Vec3[][] = [f.verts.map((i) => solid.vertices[i])];
    for (const h of HEXAGONS) cells = cells.flatMap((c) => [clip(c, h, cut, 1), clip(c, h, cut, -1)].filter((q) => q.length > 2));
    for (const c of cells) {
      try {
        const { basis, outline } = stickerOutline(c, n);
        out.push({ face, kind: 'any', at: outline.map((p) => round(to3D(basis, p, 0))) });
      } catch {
        // too small to carry a sticker
      }
    }
  }
  return out;
}

it('export', () => {
  const { visuals } = buildVisuals();
  const s = StarminxState.solved();
  const pieces = COLOURED.map((id) => {
    const m = s.matrix(id);
    const [body, ...stickers] = visuals[id].group.children as THREE.Mesh[];
    const at = (g: THREE.BufferGeometry) => points(g).map((v) => round(mat3Vec(m, v)));
    return { id, kind: PIECES[id].kind, caps: PIECES[id].caps, body: at(body.geometry), stickers: stickers.map((k, i) => ({ face: PIECES[id].faces[i], at: at(k.geometry) })) };
  });
  mkdirSync('fit-out/tuttstarminx', { recursive: true });
  writeFileSync(
    'fit-out/tuttstarminx/mesh.json',
    JSON.stringify({ mm: MM, normals: FACE_NORMALS, dist: FACE_NORMALS.map((_, f) => FACE_DISTANCE(f)), colours: FACE_NORMALS.map((_, f) => faceColor(f)), pieces, wrong: { deep: stickersAt(CUT * 0.97), shallow: stickersAt(CUT * 1.03) }, check: stickersAt(CUT) }),
  );
});
