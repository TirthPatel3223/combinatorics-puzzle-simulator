/**
 * Writes the app's final meshes for layover.py: fit-out/masterball/mesh.json. `wrong` has its caps cut 4 degrees too high.
 *   npx vitest run --config tools/masterball/vitest.config.ts tools/masterball/layover.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { COLORS, GEOMETRY } from '../../src/masterball/config';
import { buildVisuals } from '../../src/masterball/render/meshes';
import { segmentOf } from '../../src/masterball/state';
import { Color } from 'three';

it('writes the meshes', () => {
  const dump = (capLatitude: number) =>
    buildVisuals(capLatitude).pieces.map((mesh, i) => {
      const { position, normal, color } = mesh.geometry.attributes;
      const own = new Color(COLORS[segmentOf(i)].hex).r + new Color(COLORS[segmentOf(i)].hex).g + new Color(COLORS[segmentOf(i)].hex).b;
      const list = (a: ArrayLike<number>) => Array.from(a, (x) => +x.toFixed(5));
      return { p: list(position.array), n: list(normal.array), i: Array.from(mesh.geometry.index!.array), light: Array.from({ length: position.count }, (_, k) => +((color.getX(k) + color.getY(k) + color.getZ(k)) / own).toFixed(3)) };
    });
  mkdirSync('fit-out/masterball', { recursive: true });
  writeFileSync('fit-out/masterball/mesh.json', JSON.stringify({ colors: COLORS.map((c) => c.hex), right: dump(GEOMETRY.capLatitude), wrong: dump(GEOMETRY.capLatitude + 4) }));
});
