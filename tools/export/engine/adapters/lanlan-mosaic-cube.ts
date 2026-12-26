/**
 * LanLan Mosaic Cube (src/mosaic): every corner turns at two depths (a tip turn carries the shallow sphere, a deep
 * turn the deep one), clockwise and counter-clockwise. Turns are never blocked: MosaicState.apply takes any move.
 *
 * Frames: a sticker sits on its piece's solved face. Its centre is the centroid of the piece's region on that face
 * (sampled once from the engine's own pieceAt on the solved cube) and it moves rigidly with the piece's pose. A
 * piece's pose is a rotation, and every stickered piece shows two or three non-parallel normals, so the normals alone
 * fix the pose: no tangent is needed.
 */
import { FACE_COLORS, FACE_IDS, type FaceId } from '../../../../src/mosaic/config';
import { CORNERS, FACE_NORMAL, type Depth, type Move, invertMove } from '../../../../src/mosaic/geometry';
import { formatMove } from '../../../../src/mosaic/notation';
import { PIECES, pieceAt } from '../../../../src/mosaic/pieces';
import { MosaicState } from '../../../../src/mosaic/state';
import { type Vec3, mat3Vec } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

const DEPTHS: readonly Depth[] = ['tip', 'deep'];
const MOVES: Move[] = CORNERS.flatMap((_, corner) =>
  DEPTHS.flatMap((depth) => ([1, -1] as const).map((dir) => ({ corner, depth, dir }))),
);
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m), m]));
const TOKENS = [...BY_TOKEN.keys()];

/**
 * Centre of each sticker in the solved cube: the centroid of the piece's region on the face, from a grid of points
 * just inside the face, classified by the engine's own pieceAt.
 */
const GRID = 200;
const CENTRE = new Map<string, Vec3>();
for (const face of FACE_IDS) {
  const n = FACE_NORMAL[face];
  const ax = n.findIndex((x) => x !== 0);
  const [u, v] = [0, 1, 2].filter((i) => i !== ax);
  const sums = new Map<number, [number, number, number, number]>();
  for (let a = 0; a < GRID; a++) {
    for (let b = 0; b < GRID; b++) {
      const p: [number, number, number] = [0, 0, 0];
      p[ax] = n[ax] * 0.999;
      p[u] = -1 + (2 * (a + 0.5)) / GRID;
      p[v] = -1 + (2 * (b + 0.5)) / GRID;
      const piece = pieceAt(p);
      if (piece < 0) continue;
      const s = sums.get(piece) ?? [0, 0, 0, 0];
      sums.set(piece, [s[0] + p[0], s[1] + p[1], s[2] + p[2], s[3] + 1]);
    }
  }
  PIECES.forEach((piece, i) => {
    piece.colors.forEach((c, k) => {
      if (c !== face) return;
      const s = sums.get(i);
      if (!s) throw new Error(`mosaic: no solved region for piece ${i} sticker ${k} on ${face}`);
      CENTRE.set(`${i}:${k}`, [s[0] / s[3], s[1] / s[3], s[2] / s[3]]);
    });
  });
}

export const adapter: EngineAdapter<MosaicState> = {
  id: 'lanlan-mosaic-cube',
  title: 'LanLan Mosaic Cube',
  app: 'mosaic',
  colours: FACE_IDS.map((f: FaceId) => FACE_COLORS[f]),
  tokens: TOKENS,
  inverse: Object.fromEntries(TOKENS.map((t) => [t, formatMove(invertMove(BY_TOKEN.get(t)!))])),
  solved: () => MosaicState.solved(),
  apply(state, token) {
    const next = state.clone();
    next.apply(BY_TOKEN.get(token)!);
    return next;
  },
  stickers(state): StickerFrame[] {
    const out: StickerFrame[] = [];
    PIECES.forEach((piece, i) => {
      const pose = state.pose(i);
      piece.colors.forEach((face, k) => {
        out.push({
          key: `${i}:${k}`,
          colour: FACE_IDS.indexOf(face),
          centre: mat3Vec(pose, CENTRE.get(`${i}:${k}`)!),
          normal: mat3Vec(pose, FACE_NORMAL[face]),
        });
      });
    });
    return out;
  },
  notes: [
    'corner turns at two depths per corner (tip: lowercase name, deep: capitals), clockwise and counter-clockwise; never blocked',
    '52 moving pieces (8 corners, 24 petals, 12 edge diamonds, 8 shells) and a fixed core; 96 stickers, 16 per face',
    'shell pieces show no sticker and are not exported: a piece is carried by a turn from its own point only, so the shell poses never change what a sticker does later; the sticker state is complete for the visible puzzle',
    'sticker centres are centroids of each piece region on its face (sampled from the engine pieceAt), carried by the piece pose; normals fix the pose, so no tangents',
  ],
};
