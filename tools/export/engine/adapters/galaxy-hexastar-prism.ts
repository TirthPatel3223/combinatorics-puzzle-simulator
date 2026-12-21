/**
 * Galaxy Puzzle Hexastar Prism (src/hexastar): a face-turning hexagonal dipyramid prism that only jumbles.
 *
 * Tokens: for each of the 18 axes (B1..B12 tilted halves, M1..M6 middle slices) the move the app offers on a click,
 * "turn to the next cut-alignment stop", clockwise (`B1+`) or anticlockwise (`B1-`), exactly HexState.nextStop(axis, dir)
 * followed by HexState.applyMut, as app.ts does. The stop angle depends on the state (a stop is wherever moving cuts
 * land on the fixed planes), so one token becomes several moves in the export. Legality is HexState.checkTurn (a piece
 * straddling the cut blocks the turn) and nextStop returning a stop; both are the engine's own calls, and `apply`
 * returns null when either refuses. The inverse of `X+` is `X-` (the engine finds the same stop back).
 * The bare `B1` (fixed 104.48 deg) and `+<deg>` notations are algorithm shorthands for the same stops, not extra moves.
 *
 * Frames: every surface piece is a rigid body turned about the origin by an interned rotation (HexState.orientation).
 * A sticker's centre is the centroid of its polygon on the prism face, its normal the prism face normal, both rotated by
 * the piece pose; the hollow core means only surface pieces (194, with 236 stickers: 43 + 43 + 6 x 25) exist.
 * No tangent: a rotation about the origin fixing both centre and normal can only exist for a sticker centred on its own
 * normal axis, and those are the 8 face-centre pieces, which have 6-fold rotational symmetry about that axis (checked on
 * their vertex sets), so a turn about the normal is not visible and changes no later behaviour. Every other sticker's
 * (centre, normal) fixes the pose uniquely. No hidden state: a piece is only its pose; shape, protrusion and
 * legality all derive from the poses. There is no fixed core: pieces are reported as the app stores them.
 * The jumbled shapes are not confined to a finite set (turns by arccos(-1/4) are not a rational part of a full turn),
 * so the export is expected to stop at the shape budget.
 */
import { FACE_COLORS, OUTER_FACES } from '../../../../src/hexastar/config';
import { AXIS_ORDER, type AxisId } from '../../../../src/hexastar/geometry';
import { HEX_PIECES } from '../../../../src/hexastar/pieces';
import { HexState } from '../../../../src/hexastar/state';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, polygonCentroid, turn } from '../helpers';

const TOKENS = AXIS_ORDER.flatMap((a) => [`${a}+`, `${a}-`]);
const STICKERS = HEX_PIECES.flatMap((p) =>
  p.stickers.map((s) => ({
    piece: p.id,
    key: s.id,
    colour: OUTER_FACES.indexOf(s.face),
    centre: polygonCentroid(s.verts),
    normal: s.normal,
  })),
);

export const adapter: EngineAdapter<HexState> = {
  id: 'galaxy-hexastar-prism',
  title: 'Galaxy Puzzle Hexastar Prism',
  app: 'hexastar',
  colours: OUTER_FACES.map((f) => `${f}#${FACE_COLORS[f].toString(16).padStart(6, '0')}`),
  // dyadic coordinates (k/32, k/64, k/128) sit exactly on a rounding boundary at 4-6 decimals and split one position into two ids; 8 decimals clears them
  decimals: 8,
  tokens: TOKENS,
  inverse: Object.fromEntries(TOKENS.map((t) => [t, t.endsWith('+') ? `${t.slice(0, -1)}-` : `${t.slice(0, -1)}+`])),
  solved: () => new HexState(),
  apply(state, token) {
    const axis = token.slice(0, -1) as AxisId;
    const dir = token.endsWith('+') ? 1 : -1;
    if (!state.canTurn(axis)) return null;
    const stop = state.nextStop(axis, dir);
    if (!stop) return null;
    const next = state.clone();
    next.applyMut({ axis, angleRad: stop.angleRad });
    return next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const r = state.orientation(s.piece);
      return { key: s.key, colour: s.colour, centre: move(r, s.centre), normal: turn(r, s.normal) };
    });
  },
  notes: [
    'tokens are next-stop turns (B1+ / B1-), the stop angle is state dependent',
    'hollow core: 194 surface pieces, 236 stickers; no tangent (face-centre pieces are 6-fold symmetric)',
  ],
};
