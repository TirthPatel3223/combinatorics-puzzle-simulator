/**
 * Writes the model's sticker outlines (the ones the meshes are built from) for tools/voidmasterpent/
 * layover.py, at the fitted cut depth and at two wrong depths as controls.
 *
 *   npx vitest run -c tools/voidmasterpent/vitest.config.ts outlines
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { to3D } from '../../src/render/polygon2d';
import { CUT } from '../../src/voidmasterpent/config';
import { buildPieces } from '../../src/voidmasterpent/pieces';
import { stickerOutline } from '../../src/voidmasterpent/render/meshes';

it('writes the sticker outlines', () => {
  const models = Object.fromEntries(
    [
      ['fitted', CUT],
      ['shallow', 0.08],
      ['deep', 0.135],
    ].map(([name, cut]) => [
      name,
      buildPieces(cut as number).flatMap((piece) =>
        piece.stickers.map((s) => {
          const o = stickerOutline(s, piece.kind)!;
          return { kind: piece.kind, face: s.face, points: o.flat.map((p) => to3D(o.basis, p)) };
        }),
      ),
    ]),
  );
  mkdirSync('fit-out/voidmasterpent', { recursive: true });
  writeFileSync('fit-out/voidmasterpent/outlines.json', JSON.stringify(models));
});
