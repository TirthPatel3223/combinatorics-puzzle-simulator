/**
 * DaYan Bagua Cube (src/bagua): 45-degree jumbling face turns on a 146-piece cube. A turn is legal only when no piece
 * straddles the cut and no swept collision occurs (BaguaState.checkTurn). Tokens are the primitive 45-degree steps
 * (F+ / F-); a 90, 135 or 180 degree turn is a sequence of them (its sweep passes through every 45 degree stop).
 */
import { FACE_COLORS, FACE_ORDER } from '../../../../src/bagua/config';
import { BaguaState } from '../../../../src/bagua/state';
import { BAGUA_PIECES } from '../../../../src/bagua/pieces';
import { formatMove, parseMove } from '../../../../src/bagua/notation';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, polygonCentroid, turn } from '../helpers';

const TOKENS = FACE_ORDER.flatMap((f) => [`${f}+`, `${f}-`]);
const BY_TOKEN = new Map(
  TOKENS.map((t) => {
    const m = parseMove(t);
    if (!m || formatMove(m) !== t) throw new Error(`bad token ${t}`);
    return [t, m] as const;
  }),
);
const INVERSE: Record<string, string> = Object.fromEntries(TOKENS.map((t) => [t, t.endsWith('+') ? `${t[0]}-` : `${t[0]}+`]));

const STICKERS = BAGUA_PIECES.flatMap((p) =>
  p.stickers.map((s, k) => ({
    piece: p.id,
    key: `${p.id}:${k}`,
    colour: FACE_ORDER.indexOf(s.face),
    centre: polygonCentroid(s.verts),
    normal: s.normal,
  })),
);

export const adapter: EngineAdapter<BaguaState> = {
  id: 'dayan-bagua-cube',
  title: 'DaYan Bagua Cube',
  app: 'bagua',
  colours: FACE_ORDER.map((f) => `${f}:0x${FACE_COLORS[f].toString(16)}`),
  tokens: TOKENS,
  inverse: INVERSE,
  solved: () => BaguaState.solved(),
  apply(state, token) {
    const next = state.clone();
    return next.apply(BY_TOKEN.get(token)!) === null ? null : next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const r = state.orientation(s.piece);
      return { key: s.key, colour: s.colour, centre: move(r, s.centre), normal: turn(r, s.normal) };
    });
  },
  notes: [
    'tokens are 45-degree steps only; 90/135/180 degree turns are sequences of them',
    'pieces rotate rigidly about the origin; no hidden state',
  ],
};
