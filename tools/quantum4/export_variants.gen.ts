/**
 * Exports the F-face sticker outlines (the final rounded, inset stickers) of the Quantum Cube V1-V4 for the
 * face-on photo layover (`tools/quantum4/layover_variants.py`). The F face is seen from outside with x to the
 * right and y up. Output: dev-assets/quantum-v123/model_<variant>_F.json
 *
 * Run: npx vitest run --config tools/quantum4/vitest.config.ts tools/quantum4/export_variants.gen.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'vitest';
import { getPieceSet } from '../../src/quantum4/pieces';
import { buildStickerWorldPolygons } from '../../src/quantum4/render/pieces';

test('export the F-face stickers of every Quantum Cube variant', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const outDir = resolve(here, '../../dev-assets/quantum-v123');
  mkdirSync(outDir, { recursive: true });
  for (const variant of ['v1', 'v2', 'v3', 'v4'] as const) {
    const stickers: { kind: string; label: string; poly: number[][] }[] = [];
    for (const piece of getPieceSet(variant).pieces) {
      if (!piece.surface) continue;
      const polys = buildStickerWorldPolygons(piece);
      piece.stickers.forEach((st, i) => {
        if (st.face !== 'F') return;
        stickers.push({ kind: st.kind, label: st.id, poly: polys[i].map((p) => [p[0], p[1]]) });
      });
    }
    writeFileSync(resolve(outDir, `model_${variant}_F.json`), JSON.stringify({ variant, stickers }));
  }
});
