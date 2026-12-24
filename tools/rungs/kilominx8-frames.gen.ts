/**
 * The 8×8 Kilominx for export_rungs.py: centre and normal of every sticker, and where each turn of a layer by
 * one fifth takes it. (The other minxes come from the solving pipeline's collection.)
 *
 * Run: npx vitest run --config tools/rungs/vitest.config.ts      Output: tools/rungs/out/kilominx-8x8.json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { LAYERS } from '../../src/kilominx8/config';
import { FACES, GROUP, faceOfPoint, moveRotation } from '../../src/kilominx8/geometry';
import { formatMove } from '../../src/kilominx8/notation';
import { KINDS } from '../../src/kilominx8/pieces';
import { buildShapes } from '../../src/kilominx8/render/csg';
import { Kilominx8State } from '../../src/kilominx8/state';
import { type Vec3, mat3Vec } from '../../src/puzzle/vec';
import { loadManifoldKernel } from '../../src/render/manifold';
import { to3D } from '../../src/render/polygon2d';

it('writes the 8×8 Kilominx', async () => {
  const shapes = buildShapes(await loadManifoldKernel());
  const stickers = KINDS.flatMap(({ kind, pieces, home }) =>
    pieces.flatMap((piece, i) =>
      shapes[kind].stickers.map((s) => {
        const n = s.outline.length;
        const mean = s.outline.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n] as [number, number], [0, 0]);
        const m = GROUP[home[i]];
        const at = mat3Vec(m, kind === 'cap' ? s.basis.normal : to3D(s.basis, mean));
        return { piece, at, normal: FACES[faceOfPoint(mat3Vec(m, s.basis.normal))].n };
      }),
    ),
  );
  const near = (p: Vec3): number => {
    const d = stickers.map((s) => Math.hypot(s.at[0] - p[0], s.at[1] - p[1], s.at[2] - p[2]));
    const best = d.indexOf(Math.min(...d));
    if (d[best] > 0.01) throw new Error('a turn takes a sticker to no place');
    return best;
  };
  const moves = Object.fromEntries(
    FACES.flatMap((_, face) =>
      Array.from({ length: LAYERS }, (_, layer) => {
        const move = { face, layer, k: 1 };
        const carried = new Set(Kilominx8State.solved().members(move));
        const r = moveRotation(move);
        return [formatMove(move), stickers.map((s, i) => (carried.has(s.piece) ? near(mat3Vec(r, s.at)) : i))];
      }),
    ),
  );
  mkdirSync(join(__dirname, 'out'), { recursive: true });
  writeFileSync(join(__dirname, 'out/kilominx-8x8.json'), JSON.stringify({ frames: stickers.map((s) => [...s.at, ...s.normal]), moves }));
});
