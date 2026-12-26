/**
 * Writes the final meshes of the 4D8 (as shown in the app) for tools/octa/layover.py. `wrong` has the tips' feet and
 * their cut-off points 10% further out.   npx vitest run -c tools/octa/vitest.config.ts export4d8
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import type * as THREE from 'three';
import { it } from 'vitest';
import { BASE_SUM, CAP_SUM } from '../../src/mefferts4d8/config';
import { CORNERS } from '../../src/mefferts4d8/geometry';
import { type Piece, buildPieces } from '../../src/mefferts4d8/pieces';
import { bodyGeometry, stickerOutline } from '../../src/mefferts4d8/render/meshes';

const points = (g: THREE.BufferGeometry) => {
  const p = g.getAttribute('position');
  return [...new Map(Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)].map((x) => +x.toFixed(5))).map((v) => [v.join(), v])).values()];
};
/** Faces 0-7 are the planes of the side stickers, 8-15 those of the caps, in the order of CORNERS. */
const dump = (pieces: readonly Piece[], cap: number) => ({
  faces: [1, cap].flatMap((d) => CORNERS.map((c) => ({ n: c.dir, d: d / Math.sqrt(3) }))),
  pieces: pieces.map((p) => ({
    tip: p.tip ? CORNERS[p.corner].signs : null,
    body: points(bodyGeometry(p)),
    stickers: p.stickers.map((s) => ({ face: CORNERS.findIndex((c) => c.dir === s.normal) + (s.cap ? 8 : 0), family: s.cap ? 'cap' : 'side', at: stickerOutline(s) })),
  })),
});

it('exports the 4D8', () => {
  mkdirSync('fit-out/octa/mesh', { recursive: true });
  const right = dump(buildPieces(), CAP_SUM);
  const wrong = dump(buildPieces(BASE_SUM * 1.1, CAP_SUM * 1.1), CAP_SUM * 1.1);
  writeFileSync('fit-out/octa/mesh/mefferts-4d8.json', JSON.stringify({ right, wrong }));
});
