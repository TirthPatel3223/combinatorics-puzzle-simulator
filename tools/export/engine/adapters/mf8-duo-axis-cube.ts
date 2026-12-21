/**
 * MF8 Duo Axis Cube (src/duoaxis): an Axis Cube mechanism whose U/D axis has thin layers (a 3x3x5 base). Whole
 * face turns of all six mechanism faces are never blocked; the thin layers 1U 1D 2U 2D are blocked by the engine's
 * own straddler test (DuoState.checkTurn), never re-implemented here.
 *
 * Tokens are quarter turns each way (a half turn is two quarters; blocking depends only on the state before the
 * turn, so nothing is lost). Frames: a sticker is its home polygon moved by the piece's orientation in cube
 * coordinates (WORLD_ROTATIONS). No tangents: solid centre stickers are not visibly different turned in place and
 * the engine stores nothing but the piece orientations. The two buried centre halves carry no stickers and their
 * orientation (a quarter turn of a square about its axis) changes no later behaviour, so no hidden frame is added.
 */
import { COLOR_FACES, COLOR_NAMES } from '../../../../src/duoaxis/config';
import { WORLD_ROTATIONS } from '../../../../src/duoaxis/geometry';
import { formatMove, parseMove } from '../../../../src/duoaxis/notation';
import { DUO_PIECES } from '../../../../src/duoaxis/pieces';
import { DuoState } from '../../../../src/duoaxis/state';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, polygonCentroid, turn } from '../helpers';

const BASES = ['U', 'D', 'R', 'L', 'F', 'B', '1U', '1D', '2U', '2D'];
const TOKENS = BASES.flatMap((b) => [b, `${b}'`]);
const inv = (t: string): string => (t.endsWith("'") ? t.slice(0, -1) : `${t}'`);

const STICKERS = DUO_PIECES.flatMap((p) =>
  p.stickers.map((s, k) => ({
    piece: p.id,
    key: `${p.id}:${k}`,
    colour: COLOR_FACES.indexOf(s.face),
    centre: polygonCentroid(s.verts),
    normal: s.normal,
  })),
);

export const adapter: EngineAdapter<DuoState> = {
  id: 'mf8-duo-axis-cube',
  title: 'MF8 Duo Axis Cube',
  app: 'duoaxis',
  colours: COLOR_FACES.map((f) => COLOR_NAMES[f]),
  tokens: TOKENS,
  inverse: Object.fromEntries(TOKENS.map((t) => [t, inv(t)])),
  solved: () => DuoState.solved(),
  apply(state, token) {
    const mv = parseMove(token)!;
    if (formatMove(mv) !== token) throw new Error(`token round trip ${token}`);
    const next = state.clone();
    return next.apply(mv) === null ? null : next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const r = WORLD_ROTATIONS[state.orientationIndex(s.piece)];
      return { key: s.key, colour: s.colour, centre: move(r, s.centre), normal: turn(r, s.normal) };
    });
  },
  notes: [
    'shape-shifting: thin layers 1U/1D/2U/2D blocked when any piece straddles the 2/3 cut',
    'tokens are quarter turns; half turns are two quarters',
    'no fixed core: piece orientations are stored as the app stores them',
  ],
};
