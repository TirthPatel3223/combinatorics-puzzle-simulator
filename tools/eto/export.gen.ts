/**
 * Writes the final meshes (as shown in the app) for the layover over photos, in units of a corner's distance:
 * every sticker with its face and family, and the hull points of the bodies. `wrong` is the same puzzle with
 * every cut 10% further out, to show that the layover tells a wrong model from a right one.
 *
 *   npx vitest run -c tools/eto/vitest.config.ts export
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import type * as THREE from 'three';
import { it } from 'vitest';
import { CUT, FACES } from '../../src/eto/config';
import { type EtoModel, buildModel } from '../../src/eto/pieces';
import { pieceGeometry } from '../../src/eto/render/meshes';

const points = (g: THREE.BufferGeometry, k: number) => {
  const p = g.getAttribute('position');
  const seen = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i) / k, p.getY(i) / k, p.getZ(i) / k].map((x) => +x.toFixed(5));
    seen.set(v.join(), v);
  }
  return [...seen.values()];
};
const dump = (model: EtoModel) => ({
  faces: FACES.map((f) => ({ key: f.key, n: f.n, d: 1 })),
  pieces: model.pieces.slice(0, model.surface).map((p) => {
    const g = pieceGeometry(model, p);
    return { body: points(g.body, model.k), stickers: g.stickers.map((s) => ({ face: s.face, family: p.kind, at: points(s.geometry, model.k) })) };
  }),
});

it('export', () => {
  mkdirSync('fit-out/edgeturn', { recursive: true });
  writeFileSync('fit-out/edgeturn/mesh-eto.json', JSON.stringify({ right: dump(buildModel()), wrong: dump(buildModel(CUT * 1.1)) }));
});
