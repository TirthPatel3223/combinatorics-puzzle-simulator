/**
 * Writes the final meshes of the octahedral Mixups (as shown in the app) for tools/octa/layover.py: every sticker with
 * its face and family, and the corner points of the bodies, in half edges of the mechanism's cube. `wrong` is the same
 * puzzle with every cut 10% further out, to show that the layover tells a wrong model from the right one.
 *
 *   npx vitest run -c tools/octa/vitest.config.ts export
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import type * as THREE from 'three';
import { it } from 'vitest';
import { MIXUP_CATALOG, type MixupSpec } from '../../src/mixup/catalog';
import { octaFaces } from '../../src/mixup/octaPieces';
import { buildMixupPieces } from '../../src/mixup/pieces';
import { buildAllPieceMeshSpecs } from '../../src/mixup/render/pieces';

const points = (g: THREE.BufferGeometry) => {
  const p = g.getAttribute('position');
  const seen = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)].map((x) => +x.toFixed(5));
    seen.set(v.join(), v);
  }
  return [...seen.values()];
};

function dump(spec: MixupSpec) {
  const faces = octaFaces(spec.octa!.solid);
  const pieces = buildMixupPieces(spec);
  const meshes = buildAllPieceMeshSpecs(pieces, undefined, undefined, spec.octa);
  return {
    faces: faces.map((f) => ({ n: f.plane.n, d: f.plane.d })),
    pieces: pieces.map((p, i) => ({
      body: points(meshes[i].bodyGeo),
      stickers: meshes[i].stickers.map((s, k) => ({
        face: faces.findIndex((f) => f.plane.n.every((x, j) => Math.abs(x - p.stickers[k].normal[j]) < 1e-9)),
        family: p.kind,
        at: points(s.geometry),
      })),
    })),
  };
}

const SCAN = process.env.OCTA_BORDER?.split(',').map(Number);
const wrong = (s: MixupSpec): MixupSpec => ({
  ...s,
  tCut: s.tCut * 1.1,
  octa: { ...s.octa!, ...(s.octa!.strip ? { strip: s.octa!.strip * 1.1 } : {}), ...(s.octa!.boxFrom ? { boxFrom: s.octa!.boxFrom * 1.1 } : {}) },
});

it.each(MIXUP_CATALOG.filter((s) => s.octa).map((s) => [s.id, s] as const))('export %s', (id, spec) => {
  mkdirSync('fit-out/octa/mesh', { recursive: true });
  if (SCAN) return void SCAN.forEach((b) => writeFileSync(`fit-out/octa/mesh/${id}@${b}.json`, JSON.stringify({ right: dump({ ...spec, octa: { ...spec.octa!, borderMm: b } }) })));
  writeFileSync(`fit-out/octa/mesh/${id}.json`, JSON.stringify({ right: dump(spec), wrong: dump(wrong(spec)) }));
});
