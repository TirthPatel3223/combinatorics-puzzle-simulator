/**
 * Writes the final meshes of the Dual Octahedron (as shown in the app) for tools/octahedra/dual_layover.py, in
 * the units of the spec's planes: every coloured cap (its rounded top) and the pale plastic under it. `wide`
 * and `deep` are the same puzzle with every cut 10% further from and nearer to the centre.
 *
 *   npx vitest run -c tools/octahedra/vitest.config.ts dual_mesh
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import type * as THREE from 'three';
import { it } from 'vitest';
import { type OctaModel, buildModel } from '../../src/octahedra/pieces';
import { pieceGeometry } from '../../src/octahedra/render/meshes';
import { OCTA_SPECS } from '../../src/octahedra/specs';

const positions = (g: THREE.BufferGeometry, k: number) => {
  const p = g.getAttribute('position');
  return Array.from({ length: p.count }, (_, i) => [p.getX(i) / k, p.getY(i) / k, p.getZ(i) / k].map((x) => +x.toFixed(5)));
};

function dump(model: OctaModel) {
  return {
    faces: model.spec.faces.map((f) => ({ key: f.key, n: f.n, color: f.color })),
    pieces: model.pieces.slice(0, model.surface).map((p) => {
      const g = pieceGeometry(model, p);
      return {
        family: p.stickers.length === 4 ? 'corner' : p.stickers.length === 2 ? 'edge' : 'triangle',
        centre: p.centroid.map((x) => x / model.k),
        core: positions(g.body, model.k),
        caps: g.stickers.filter((s) => s.part === 'top').map((s) => ({ face: s.face, at: positions(s.geometry, model.k) })),
      };
    }),
  };
}

it('export the Dual Octahedron', () => {
  const out = process.env.OCTA_OUT ?? 'fit-out/dual';
  mkdirSync(out, { recursive: true });
  const spec = OCTA_SPECS['diansheng-dual-octahedron'];
  const cut = spec.cuts[0].d;
  const scaled = (f: number) => dump(buildModel({ ...spec, cuts: spec.cuts.map((c) => ({ ...c, d: c.d * f })) }));
  writeFileSync(`${out}/mesh-dual.json`, JSON.stringify({ cut, right: dump(buildModel(spec)), wide: scaled(1.1), deep: scaled(0.9) }));
});
