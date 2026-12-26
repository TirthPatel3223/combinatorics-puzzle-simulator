/** MF8 Elite Skewb Cube (src/eliteskewb): corner turns at three depths, never blocked. */
import { FACE_COLORS } from '../../../../src/config';
import { CORNERS, DEPTHS, type Move } from '../../../../src/eliteskewb/geometry';
import { formatMove } from '../../../../src/eliteskewb/notation';
import { PIECES } from '../../../../src/eliteskewb/pieces';
import { EliteSkewbState } from '../../../../src/eliteskewb/state';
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

export const adapter: EngineAdapter<EliteSkewbState> = {
  id: 'elite-skewb',
  title: 'MF8 Elite Skewb Cube',
  app: 'eliteskewb',
  colours: FACE_IDS.map((f) => FACE_COLORS[f]),
  tokens: TOKENS,
  inverse: Object.fromEntries(TOKENS.map((t) => [t, t.endsWith("'") ? t.slice(0, -1) : `${t}'`])),
  solved: () => EliteSkewbState.solved(),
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
  notes: ['no fixed core: whole-cube orientation is part of the state, as the app stores it'],
};
