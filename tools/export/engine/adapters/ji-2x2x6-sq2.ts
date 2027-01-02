/**
 * The 2x2x6 SQ2 (src/camosq2): a 2x2x2 whose corners carry wedges. The six halves turn by quarter turns like a 2x2x2's,
 * whatever shape that gives. On a side where all four corners point outwards, the sixteen outer wedges form a ring that
 * turns by itself in steps of 22.5 degrees, and so do the sixteen inner ones.
 *
 * Tokens: the six halves by a quarter each way (`U`, `U'`), and each ring of each side by one step each way (`Uo1`,
 * `Uo1'`, `Ui1`, `Ui1'`). A ring turns only while it is whole (`canMove`).
 *
 * Stickers: the engine's own polygons (geometry.ts `CELLS`): the middle of each and the normal of its face, carried by the
 * turn of its piece (`pieceMatrices`). 8 bricks and 64 wedges.
 */
import { CELLS, pieceMatrices } from '../../../../src/camosq2/geometry';
import { formatMove } from '../../../../src/camosq2/notation';
import { CamoState, FACES, type Move, RINGS, half, invertMove, ringTurn } from '../../../../src/camosq2/state';
import { FACE_IDS, FACE_NORMALS } from '../../../../src/puzzle/pieces';
import { type Vec3, mat3Vec } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { polygonCentroid } from '../helpers';

const LIST: Move[] = [
  ...FACES.flatMap((f) => [half(f, 1), half(f, -1)]),
  ...FACES.flatMap((f) => RINGS.flatMap((r) => [ringTurn(f, r, 1), ringTurn(f, r, -1)])),
];
const MOVES = new Map(LIST.map((m) => [formatMove(m), m]));
const INVERSE: Record<string, string> = Object.fromEntries(LIST.map((m) => [formatMove(m), formatMove(invertMove(m))]));

interface Home {
  readonly piece: number;
  readonly key: string;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
  readonly part: string;
}
const HOMES: Home[] = CELLS.flatMap((cell) =>
  cell.stickers.map((s, k) => ({ piece: cell.id, key: `${cell.id}:${k}`, colour: FACE_IDS.indexOf(s.face), centre: polygonCentroid(s.polygon), normal: FACE_NORMALS[s.face], part: cell.part === 'b' ? 'brick' : cell.part === 'o' ? 'outer wedge' : 'inner wedge' })),
);

export const adapter: EngineAdapter<CamoState> = {
  id: 'ji-2x2x6-sq2',
  title: '2x2x6 SQ2',
  app: 'camosq2',
  colours: FACE_IDS.map((f) => `${f}`),
  tokens: [...MOVES.keys()],
  inverse: INVERSE,
  solved: () => CamoState.solved(),
  apply(state, token) {
    const m = MOVES.get(token)!;
    if (!state.canMove(m)) return null;
    const next = state.clone();
    next.apply(m);
    return next;
  },
  stickers(state): StickerFrame[] {
    const turned = pieceMatrices(state);
    return HOMES.map((h) => ({ key: h.key, colour: h.colour, centre: mat3Vec(turned[h.piece], h.centre), normal: mat3Vec(turned[h.piece], h.normal), part: h.part }));
  },
  notes: [
    `${CELLS.length} pieces (8 bricks, 32 outer and 32 inner wedges), ${HOMES.length} stickers`,
    'halves turn by quarters and never block; a ring of wedges turns by 22.5 degrees only while all four corners of its side point outwards',
    'no fixed core: the cuboid with one colour a side is solved however it is held, and pieces that look the same may trade places',
  ],
};
