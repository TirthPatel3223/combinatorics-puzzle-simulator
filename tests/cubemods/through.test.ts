import { describe, expect, it } from 'vitest';
import { CUBEMODS } from '../../src/cubemods/ids';
import { modelOf } from '../../src/cubemods/model';
import { buildPieces } from '../../src/cubemods/render/csg';
import { specOf } from '../../src/cubemods/specs';
import { readyPieces } from '../ready';

const STICKERLESS = CUBEMODS.map((p) => p.id).filter((id) => specOf(id).look.skin === 'paint' && specOf(id).look.border === 0);

describe('stickerless puzzles', () => {
  it('are found', () => expect(STICKERLESS).toHaveLength(3));

  it.each(STICKERLESS)('%s is coloured all the way through, the part in the middle too', async (id) => {
    const model = modelOf(specOf(id));
    const pieces = [...model.pieces, ...(model.core ? [model.core] : [])];
    (await readyPieces(model, (wasm) => buildPieces(wasm, model, pieces), pieces.map((_, i) => i))).forEach((b, i) => expect(b.paint.some((p) => p < 0), `piece ${i}`).toBe(false));
  });
});
