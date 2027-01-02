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
    const near = (a: Vec3, b: Vec3): boolean => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6;
    model.pieces.forEach((p, piece) => {
      const raw = model.kinds[p.kind].stickers.map((s) => {
        const flat = s.tile.flat;
        const mid: [number, number] = [flat.reduce((a, q) => a + q[0], 0) / flat.length, flat.reduce((a, q) => a + q[1], 0) / flat.length];
        const lay = (v: Vec3): Vec3 => mat3Vec(GROUP[p.home], mat3Vec(GROUP[s.turn], v));
        return { centre: lay(onFlat(mid, 1)), normal: lay(up) };
      });
      // The model keeps one tile of a piece for each face, and of a tile that its fifth of the face cuts through only the
      // part inside. So the middles are made the same under every turn that keeps the piece in place: then a piece turned
      // in its own place shows its stickers exactly where they were.
      const keeps = GROUP.filter((g) => near(mat3Vec(g, p.rep), p.rep));
      for (const st of raw) {
        let sum: Vec3 = [0, 0, 0];
        for (const g of keeps) {
          const from = raw.find((o) => near(mat3Vec(g, o.normal), st.normal))!;
          const c = mat3Vec(g, from.centre);
          sum = [sum[0] + c[0], sum[1] + c[1], sum[2] + c[2]];
        }
        const centre: Vec3 = [sum[0] / keeps.length, sum[1] / keeps.length, sum[2] / keeps.length];
        const n = st.normal;
        stickers.push({ piece, colour: FACES.findIndex((f) => f.n[0] * n[0] + f.n[1] * n[1] + f.n[2] * n[2] > 0.999), centre, normal: n });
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
