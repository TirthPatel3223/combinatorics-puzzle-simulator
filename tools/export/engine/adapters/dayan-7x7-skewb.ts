/** DaYan 7x7 Skewb (src/dayan7skewb): corner turns at six depths, never blocked, no fixed core. */
import { FACE_COLORS } from '../../../../src/dayan7skewb/config';
import { CORNERS, DEPTHS, type Move } from '../../../../src/dayan7skewb/geometry';
import { formatMove } from '../../../../src/dayan7skewb/notation';
import { PIECES } from '../../../../src/dayan7skewb/pieces';
import { Dayan7SkewbState } from '../../../../src/dayan7skewb/state';
import { FACE_IDS, FACE_NORMALS } from '../../../../src/puzzle/pieces';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, polygonCentroid, turn } from '../helpers';

const MOVES: Move[] = CORNERS.flatMap((_, corner) =>
  DEPTHS.flatMap((depth) => ([1, -1] as const).map((dir) => ({ corner, depth, dir }))),
);
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m), m]));
const TOKENS = [...BY_TOKEN.keys()];
const STICKERS = PIECES.flatMap((p, piece) =>
  p.stickers.map((s, k) => ({ piece, key: `${piece}:${k}`, colour: FACE_IDS.indexOf(s.face), centre: polygonCentroid(s.polygon), normal: FACE_NORMALS[s.face] })),
);

export const adapter: EngineAdapter<Dayan7SkewbState> = {
  id: 'dayan-7x7-skewb',
  title: 'DaYan 7x7 Skewb',
  app: 'dayan7skewb',
  colours: FACE_IDS.map((f) => FACE_COLORS[f]),
  tokens: TOKENS,
  inverse: Object.fromEntries(TOKENS.map((t) => [t, t.endsWith("'") ? t.slice(0, -1) : `${t}'`])),
  solved: () => Dayan7SkewbState.solved(),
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
    'no fixed core: whole-cube orientation is part of the state, as the app stores it',
    'six depths per corner (tip, ring, layer, tip+ring, ring+layer, half); every turn is legal in every state',
    'the 8 hidden core pieces (no sticker) turn with their layers; they never affect a sticker or a later legal move, so no pseudo-sticker is exposed',
  ],
};
