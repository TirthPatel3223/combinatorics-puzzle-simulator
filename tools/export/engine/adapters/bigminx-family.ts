/**
 * The large Megaminxes of src/bigminx: Examinx (11 layers), Zettaminx (13), Yottaminx (15) and Ronnaminx (17). Twelve faces
 * in fifths, every layer of every face down to the middle one; never blocked. The 1x1 Megaminx of the same engine has no
 * piece that moves against another, so there is nothing to export for it.
 *
 * A sticker is a tile of the engine's model: its middle on the flat face (the engine domes the faces only for the eye),
 * laid on its piece by the engine's own rotations.
 */
import { BIGMINX_IDS, type BigminxId } from '../../../../src/bigminx/ids';
import { bigminxModel, onFace as onFlat } from '../../../../src/bigminx/model';
import { formatMove } from '../../../../src/bigminx/notation';
import { BigminxState } from '../../../../src/bigminx/state';
import { FACES, FACE_NAMES, GROUP, type Move, invertMove } from '../../../../src/petaminx/geometry';
import { type Vec3, mat3Vec } from '../../../../src/puzzle/vec';
import type { EngineAdapter } from '../adapter';
import { type PlainSticker, plainAdapter } from '../plain';

function bigminx(id: BigminxId): EngineAdapter<BigminxState> {
  return plainAdapter<BigminxState, Move>({ id, title: id, app: 'bigminx' }, () => {
    const model = bigminxModel(id);
    const up = FACES[0].n;
    const stickers: PlainSticker[] = [];
    model.pieces.forEach((p, piece) => {
      for (const s of model.kinds[p.kind].stickers) {
        const flat = s.tile.flat;
        const mid: [number, number] = [flat.reduce((a, q) => a + q[0], 0) / flat.length, flat.reduce((a, q) => a + q[1], 0) / flat.length];
        const lay = (v: Vec3): Vec3 => mat3Vec(GROUP[p.home], mat3Vec(GROUP[s.turn], v));
        const normal = lay(up);
        stickers.push({ piece, colour: FACES.findIndex((f) => f.n[0] * normal[0] + f.n[1] * normal[1] + f.n[2] * normal[2] > 0.999), centre: lay(onFlat(mid, 1)), normal });
      }
    });
    const slabs = model.spec.cuts.length;
    return {
      colours: FACE_NAMES.map((n) => `face ${n}`),
      stickers,
      solved: () => BigminxState.solved(model),
      clone: (s) => s.clone(),
      play: (s, m) => s.apply(m),
      pose: (s, piece) => GROUP[s.pose(piece)],
      moves: Array.from({ length: slabs + 1 }, (_, layer) => FACES.flatMap((_, face) => [1, -1].map((k): Move => ({ face, k, layer })))).flat(),
      name: formatMove,
      invert: invertMove,
      notes: [`${model.spec.name}: ${model.spec.layers} layers, ${model.pieces.length} pieces, ${stickers.length} tiles`],
    };
  });
}

export const adapters: EngineAdapter<BigminxState>[] = BIGMINX_IDS.filter((id) => id !== '1x1-megaminx').map(bigminx);
