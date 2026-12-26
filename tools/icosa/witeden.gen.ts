/** The Icosahedral Mixup's final stickers for tools/icosa/layover.py, right and with its cuts 12% further out. */
import { writeFileSync } from 'node:fs';
import type * as THREE from 'three';
import { it } from 'vitest';
import { V } from '../../src/icosa/frame';
import { D1_OSKAR } from '../../src/mixup/config';
import { buildIcosaShellPieces } from '../../src/mixup/icosaShell';
import { type PieceDef } from '../../src/mixup/pieces';
import { SCENE_HALF_EXTENT, buildAllPieceMeshSpecs } from '../../src/mixup/render/pieces';
import { type Vec3, cross, dot, normalize } from '../../src/puzzle/vec';

const hull = (pts: Vec3[], n: Vec3): Vec3[] => {
  const u = normalize(cross(n, [0.3, 0.5, 0.81])), w = cross(n, u), q = pts.map((p) => [dot(p, u), dot(p, w), p] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (l: typeof q) => { const h: (typeof q)[number][] = []; for (const p of l) { while (h.length > 1 && (h.at(-1)![0] - h.at(-2)![0]) * (p[1] - h.at(-2)![1]) - (h.at(-1)![1] - h.at(-2)![1]) * (p[0] - h.at(-2)![0]) <= 1e-9) h.pop(); h.push(p); } return h.slice(0, -1); };
  return [...half(q), ...half([...q].reverse())].map((x) => x[2]);
};
const dump = (pieces: readonly PieceDef[]) => {
  const faces: object[] = [], stickers: object[] = [];
  buildAllPieceMeshSpecs(pieces).forEach((m, i) => m.stickers.forEach((s, k) => {
    const { normal: n, planeOffset: d } = pieces[i].stickers[k]; const at = (s.geometry as THREE.BufferGeometry).getAttribute('position').array; const pts: Vec3[] = [];
    for (let j = 0; j < at.length; j += 3) pts.push([at[j] / SCENE_HALF_EXTENT, at[j + 1] / SCENE_HALF_EXTENT, at[j + 2] / SCENE_HALF_EXTENT]);
    const top = Math.max(...pts.map((p) => dot(p, n)));
    stickers.push({ face: faces.length, family: pieces[i].kind + (pieces[i].stickers.length > 1 ? ' tip' : ''), loops: [hull(pts.filter((p) => dot(p, n) > top - 1e-4), n)] });
    faces.push({ n, d, corners: pieces[i].poly.vertices.filter((p) => Math.abs(dot(p, n) - d) < 1e-6) });
  }));
  return { faces, stickers, flowers: [], cap: null, grip: null, corners: [], paint: true };
};
it('exports the mixup', () => writeFileSync('fit-out/icosa/mesh/icosahedral-mixup.json', JSON.stringify({ axes: V.map((v) => v.a), right: dump(buildIcosaShellPieces(0.004)), wrong: dump(buildIcosaShellPieces(0.004, D1_OSKAR * 1.12)) })));
