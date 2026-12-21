/** Megaminx (src/megaminx): 12 faces turning in fifths, never blocked; WCA R++ / R-- / D++ / D-- as bulk moves. */
import { FACE_COLORS } from '../../../../src/megaminx/config';
import { FACES, FACE_COUNT, FACE_NAMES, type Move, faceIndex, invertMove } from '../../../../src/megaminx/geometry';
import { formatMove } from '../../../../src/megaminx/notation';
import { PIECES } from '../../../../src/megaminx/pieces';
import { MegaminxState } from '../../../../src/megaminx/state';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, polygonCentroid, turn } from '../helpers';

/** Primitive steps: one fifth turn of each layer, clockwise and anticlockwise, plus the WCA bulk moves (two fifths). */
const MOVES: Move[] = [
  ...Array.from({ length: FACE_COUNT }, (_, face) => ([1, -1] as const).map((k) => ({ face, k, bulk: false }))).flat(),
  { face: faceIndex('L'), k: 2, bulk: true }, // R++
  { face: faceIndex('L'), k: -2, bulk: true }, // R--
  { face: faceIndex('U'), k: 2, bulk: true }, // D++
  { face: faceIndex('U'), k: -2, bulk: true }, // D--
];
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m), m]));
const TOKENS = [...BY_TOKEN.keys()];

const STICKERS = PIECES.flatMap((p, piece) =>
  p.stickers.map((s, k) => ({
    piece,
    key: `${piece}:${k}`,
    colour: s.face,
    centre: polygonCentroid(s.polygon),
    normal: FACES[s.face].n,
  })),
);

export const adapter: EngineAdapter<MegaminxState> = {
  id: 'megaminx',
  title: 'Megaminx',
  app: 'megaminx',
  colours: FACE_COLORS,
  tokens: TOKENS,
  inverse: Object.fromEntries(MOVES.map((m) => [formatMove(m), formatMove(invertMove(m))])),
  solved: () => MegaminxState.solved(),
  apply(state, token) {
    const next = state.clone();
    next.apply(BY_TOKEN.get(token)!);
    return next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const r = state.pose(s.piece);
      return { key: s.key, colour: s.colour, centre: move(r, s.centre), normal: turn(r, s.normal) };
    });
  },
  notes: [
    `tokens: layer fifth turns ${FACE_NAMES.join(' ')} (clockwise and anticlockwise), and the WCA bulk moves R++ R-- D++ D-- (two fifths, hold L or U)`,
    'no fixed core: the whole-puzzle orientation is part of the state, as the app stores it; the core has no sticker and its pose does not change any sticker position, so it is not exported',
    'centres: one sticker each, a plain pentagon; its turn about its own normal is invisible and does not change any sticker position, so no tangent (docs/megaminx.md: same states)',
    '132 stickers: 12 centres (1), 30 edges (2), 20 corners (3); a corner or edge pose is fixed by its sticker centres, so the centroid + normal frames identify the state',
  ],
};
