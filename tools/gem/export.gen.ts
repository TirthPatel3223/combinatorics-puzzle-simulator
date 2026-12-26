/**
 * Writes the final meshes (as shown in the app) for tools/gem/layover.py, in the units of the spec's planes:
 * every sticker with its face and family, and the hull points of the bodies. `wrong` is the same puzzle with
 * every cut 10% further out, to show that the layover tells a wrong model from a right one.
 *
 *   npx vitest run -c tools/gem/vitest.config.ts export
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import type * as THREE from 'three';
import { it } from 'vitest';
import { pieceKinds } from '../../src/gem/mixing';
import { type GemModel, buildModel } from '../../src/gem/pieces';
import { pieceGeometry } from '../../src/gem/render/meshes';
import { GEM_IDS, GEM_SPECS, type GemSpec } from '../../src/gem/specs';

const points = (g: THREE.BufferGeometry, k: number) => {
  const p = g.getAttribute('position');
  const seen = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i) / k, p.getY(i) / k, p.getZ(i) / k].map((x) => +x.toFixed(5));
    seen.set(v.join(), v);
  }
  return [...seen.values()];
};

function dump(model: GemModel) {
  const kinds = pieceKinds(model);
  return {
    faces: model.spec.faces.map((f) => ({ key: f.key, n: f.n, d: f.d })),
    pieces: model.pieces.slice(0, model.surface).map((p) => {
      const g = pieceGeometry(model, p);
      return {
        body: points(g.body, model.k),
        stickers: g.stickers.map((s) => ({
          face: s.face,
          family: `${kinds[p.id]}/${model.spec.faces[s.face].key.length}`,
          at: points(s.geometry, model.k),
        })),
      };
    }),
  };
}

const wrong = (spec: GemSpec): GemSpec => ({
  ...spec,
  cuts: spec.cuts.map((c) => ({ ...c, d: c.d * 1.1 })),
  localCuts: spec.localCuts.map((c) => ({ ...c, d: c.d * 1.1, within: c.within.map((w) => ({ ...w, d: w.d * 1.1 })) })),
});

it.each(GEM_IDS)('export %s', (id) => {
  mkdirSync('fit-out/gem', { recursive: true });
  const spec = GEM_SPECS[id];
  writeFileSync(`fit-out/gem/mesh-${id.slice(10)}.json`, JSON.stringify({ right: dump(buildModel(spec)), wrong: dump(buildModel(wrong(spec))) }));
});
