/**
 * Writes the final meshes (as shown in the app) for tools/octahedra/layover.py, in the units of the spec's planes:
 * every sticker with its face and family, and the hull points of the bodies. `wrong` is the same puzzle with
 * every cut 10% further out, to show that the layover tells a wrong model from a right one.
 *
 *   npx vitest run -c tools/octahedra/vitest.config.ts export
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import type * as THREE from 'three';
import { it } from 'vitest';
import { pieceKinds } from '../../src/octahedra/mixing';
import { type OctaModel, buildModel } from '../../src/octahedra/pieces';
import { pieceGeometry } from '../../src/octahedra/render/meshes';
import { OCTA_IDS, OCTA_SPECS, type OctaSpec } from '../../src/octahedra/specs';

const points = (g: THREE.BufferGeometry, k: number) => {
  const p = g.getAttribute('position');
  const seen = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i) / k, p.getY(i) / k, p.getZ(i) / k].map((x) => +x.toFixed(5));
    seen.set(v.join(), v);
  }
  return [...seen.values()];
};

function dump(model: OctaModel) {
  const kinds = pieceKinds(model);
  return {
    faces: model.spec.faces.map((f) => ({ key: f.key, n: f.n, d: f.d })),
    pieces: model.pieces.slice(0, model.surface).map((p) => {
      const g = pieceGeometry(model, p);
      return {
        body: points(g.body, model.k),
        stickers: g.stickers.map((s) => ({
          face: s.face,
          family: `${kinds[p.id]}`,
          at: points(s.geometry, model.k),
        })),
      };
    }),
  };
}

const wrong = (spec: OctaSpec): OctaSpec => ({
  ...spec,
  cuts: spec.cuts.map((c) => ({ ...c, d: c.d * 1.1 })),
  localCuts: spec.localCuts.map((c) => ({ ...c, d: c.d * 1.1, within: c.within.map((w) => ({ ...w, d: w.d * 1.1 })) })),
});

const OUT = process.env.OCTA_OUT ?? 'fit-out/octahedra';
/** Short names, as in photos/<name>.json and proto.py. */
const KEY = { 'diansheng-dual-octahedron': 'dual', 'lanlan-4x4-octahedron': 'lanlan4', 'limcube-hexagram-octahedron': 'hexagram' } as const;

it.each(OCTA_IDS)('export %s', (id) => {
  mkdirSync(OUT, { recursive: true });
  const spec = OCTA_SPECS[id];
  writeFileSync(`${OUT}/mesh-${KEY[id]}.json`, JSON.stringify({ right: dump(buildModel(spec)), wrong: dump(buildModel(wrong(spec))) }));
});
