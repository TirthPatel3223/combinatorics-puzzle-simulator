/**
 * Checks the CSG bodies and writes the sticker meshes of the solved cube for
 * tools/masterclover/layover.py.
 *
 *   npx vitest run -c tools/masterclover/vitest.config.ts export_mesh --disableConsoleIntercept
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { FACE_NAMES } from '../../src/masterclover/geometry';
import { PIECES, SHAPES } from '../../src/masterclover/pieces';
import { buildShapeCsg, buildShapeSolid } from '../../src/masterclover/render/csg';

// For the layover's control run: SMALL_RADIUS / BIG_RADIUS export a deliberately wrong model.
vi.mock('../../src/masterclover/config', async (original) => {
  const real = await original<typeof import('../../src/masterclover/config')>();
  return {
    ...real,
    SMALL_RADIUS: Number(process.env.SMALL_RADIUS ?? real.SMALL_RADIUS),
    BIG_RADIUS: Number(process.env.BIG_RADIUS ?? real.BIG_RADIUS),
  };
});

const OUTPUT = process.env.STICKERS_OUT ?? 'stickers.json';

/** Number of connected parts of a sticker mesh. */
function islands(indices: Uint32Array): number {
  const parent = new Map<number, number>();
  const find = (x: number): number => {
    let r = x;
    while (parent.has(r) && parent.get(r) !== r) r = parent.get(r)!;
    parent.set(x, r);
    return r;
  };
  for (let i = 0; i < indices.length; i += 3) {
    parent.set(find(indices[i + 1]), find(indices[i]));
    parent.set(find(indices[i + 2]), find(indices[i]));
  }
  return new Set([...parent.keys()].map(find)).size;
}

it('exports CSG stickers and reports the shapes', async () => {
  const wasm = await loadManifoldKernel();
  const built = SHAPES.map((_, i) => buildShapeCsg(wasm, i));

  for (let i = 0; i < SHAPES.length; i++) {
    const sharp = buildShapeSolid(wasm, i, null);
    const sharpParts = sharp.decompose();
    const round = buildShapeSolid(wasm, i);
    console.log(
      `${SHAPES[i].name}: sharp parts=${sharpParts.length} [${sharpParts.map((p) => p.volume().toFixed(5))}]`,
      `rounded vol=${round.volume().toFixed(5)} stickers=${built[i].stickers.length}`,
      `parts per sticker=${built[i].stickers.map((s) => islands(s.indices)).join('+')}`,
    );
    sharpParts.forEach((p) => p.delete());
    sharp.delete();
    round.delete();
  }

  const stickers = PIECES.flatMap((p) => {
    const m = p.orientation;
    return built[p.shape].stickers.map((s, idx) => {
      const verts: number[][] = [];
      for (let i = 0; i < s.positions.length; i += 3) {
        verts.push([...mat3Vec(m, [s.positions[i], s.positions[i + 1], s.positions[i + 2]] as Vec3)]);
      }
      const tris: number[][] = [];
      for (let i = 0; i < s.indices.length; i += 3) tris.push([s.indices[i], s.indices[i + 1], s.indices[i + 2]]);
      return { face: FACE_NAMES[p.colors[idx]], shape: SHAPES[p.shape].name, verts, tris };
    });
  });
  // A cap and its skirt are two vertex rings per island.
  const total = PIECES.reduce(
    (sum, p) => sum + built[p.shape].stickers.reduce((n, s) => n + islands(s.indices) / 2, 0),
    0,
  );
  if (!process.env.STICKERS_OUT) expect(total).toBe(120);

  mkdirSync('fit-out/masterclover', { recursive: true });
  writeFileSync(`fit-out/masterclover/${OUTPUT}`, JSON.stringify(stickers));
  console.log('exported sticker meshes:', stickers.length, 'islands:', total);
}, 120_000);
