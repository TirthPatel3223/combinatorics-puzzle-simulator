// @ts-nocheck
import { writeFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { HEX_PIECES } from '../../src/hexastar/pieces';
import { buildStickerWorldPolygon } from '../../src/hexastar/render/pieces';

/** Developer tool: DUMP_FACE=<path> writes the rounded sticker outlines of the s270 face for tools/hexastar/layover.py. */
describe.skipIf(!process.env.DUMP_FACE)('dump', () => {
  it('writes sticker outlines', () => {
    const side: { piece: number; kind: string; poly: [number, number][] }[] = [];
    const top: { piece: number; kind: string; poly: [number, number][] }[] = [];
    for (const p of HEX_PIECES) {
      for (const st of p.stickers) {
        const poly3 = buildStickerWorldPolygon(st, p);
        if (st.face === 's270') side.push({ piece: p.id, kind: p.kind, poly: poly3.map((v) => [v[0], v[2]] as [number, number]) });
        if (st.face === 'top') top.push({ piece: p.id, kind: p.kind, poly: poly3.map((v) => [v[0], v[1]] as [number, number]) });
      }
    }
    const all: { face: string; poly: [number, number, number][] }[] = [];
    for (const p of HEX_PIECES) for (const st of p.stickers) all.push({ face: st.face, poly: buildStickerWorldPolygon(st, p).map((v) => [v[0], v[1], v[2]] as [number, number, number]) });
    writeFileSync(process.env.DUMP_FACE!.replace('s270', 'all'), JSON.stringify(all));
    writeFileSync(process.env.DUMP_FACE!, JSON.stringify(side));
    writeFileSync(process.env.DUMP_FACE!.replace('s270', 'top'), JSON.stringify(top));
  });
});
