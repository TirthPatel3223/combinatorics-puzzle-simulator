/**
 * public/favicons/<id>.svg from the solved 3D models.
 *   npx vitest run --config tools/rounds/vitest.config.ts tools/rounds/favicon.gen.ts
 */
import { writeFileSync } from 'node:fs';
import Module from 'manifold-3d';
import { Vector3 } from 'three';
import { it } from 'vitest';
import { viewsOf } from '../../src/assorted/views';
import { ROUNDS } from '../../src/rounds/ids';
import { CROSSING_OF } from '../../src/rounds/puzzles/arecibo';
import { EIGHTHS, ballAt } from '../../src/rounds/puzzles/ufo';
import { buildParts } from '../../src/rounds/render/csg';
import { buildVisuals } from '../../src/rounds/render/meshes';
import { specOf } from '../../src/rounds/specs';
import { Model } from '../../src/rounds/state';
import { renderCornerFaviconSvg } from '../favicons/svgRaster';

it.each(ROUNDS.map((p) => [p.id, p.title] as const))('favicon of %s', async (id, title) => {
  const model = new Model(specOf(id));
  const { root, visuals } = buildVisuals(model, await buildParts(id, async () => {
    const wasm = await Module();
    wasm.setup();
    return wasm;
  }));
  // In an icon the grooves between the tiles would not show, nor would the balls in their windows: tiles with black walls, larger balls.
  // The other puzzles show their black grooves by themselves.
  const crossing = id in CROSSING_OF;
  const plain = !crossing && !id.startsWith('kanyon') && id !== 'verypuzzle-seven-star-ufo' && id !== 'hungarian-rings';
  for (const { id: k, mesh } of plain ? [] : visuals) {
    if (model.spec.parts[k].housing) continue;
    mesh.geometry.computeBoundingBox();
    const [middle, by] = id === 'verypuzzle-seven-star-ufo' ? [ballAt(EIGHTHS[k].ball), 1.14] : [mesh.geometry.boundingBox!.getCenter(new Vector3()).toArray(), crossing ? 0.93 : 0.97];
    // The walls of a tile are drawn black.
    const { normal, color } = mesh.geometry.attributes;
    if (by < 1) for (let i = 0; i < normal.count; i++) if (normal.getY(i) < 0.72) color.setXYZ(i, 0.01, 0.01, 0.012);
    mesh.scale.setScalar(by);
    mesh.position.set(middle[0] * (1 - by), middle[1] * (1 - by), middle[2] * (1 - by));
  }
  // Sheets of clear acrylic would hide everything, and their screws would only make the rest smaller.
  if (id === 'verypuzzle-algol') for (const m of root.children.slice(visuals.length)) root.remove(m);
  writeFileSync(`public/favicons/${id}.svg`, renderCornerFaviconSvg(root, title, viewsOf(model.spec).corner, `${id} solved corner`), 'utf-8');
});
