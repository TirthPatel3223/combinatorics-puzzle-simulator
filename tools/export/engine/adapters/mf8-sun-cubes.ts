/**
 * MF8 Sun Cube and MF8 Bandaged Sun Cube (src/sun): 45-degree jumbling face turns on a 6-axis cube.
 *
 * Tokens: every face turn the app offers as a move in SunState.legalMoves(): 45 deg each way (F+, F-), 90 deg each way
 * (F, F'), and the 180 deg turn (F2, its own inverse). Legality (straddling the cut plane / swept collision) is decided
 * only by SunState.checkTurn through SunState.apply, which returns null when blocked.
 * 135 deg turns (F3+, F3-) are left out: the app does not list them as moves (they are a 45 deg plus a 90 deg turn,
 * which are tokens of their own), exactly as in SunState.legalMoves().
 *
 * Frames: each piece is a rigid body turned about the origin by an interned exact rotation; a sticker's centre is the
 * centroid of its polygon on the exterior face and its normal the face normal, both rotated by the piece pose. There is
 * no fixed core, so the whole-cube orientation is part of the state as the app stores it. No tangent: a sticker whose
 * centre and normal are both fixed by a rotation about the origin lies on a face axis, and that is only the centre
 * octagon, which is 8-fold symmetric. There is no hidden state (a piece is only its pose).
 */
import { FACE_COLORS, FACE_ORDER, type FaceId, type SunVariantId } from '../../../../src/sun/config';
import { formatMove } from '../../../../src/sun/notation';
import { SUN_PIECES_BY_VARIANT } from '../../../../src/sun/pieces';
import { SunState, type SunMove } from '../../../../src/sun/state';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, polygonCentroid, turn } from '../helpers';

const STEPS = [1, -1, 2, -2, 4] as const;
const MOVES: SunMove[] = FACE_ORDER.flatMap((face: FaceId) => STEPS.map((steps) => ({ face, steps })));
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m), m]));
const TOKENS = [...BY_TOKEN.keys()];

const INVERSE_SUFFIX: Record<string, string> = { '+': '-', '-': '+', '': "'", "'": '' };
function inverseToken(t: string): string {
  if (t.endsWith('2')) return t;
  const suffix = t.slice(1);
  return t[0] + INVERSE_SUFFIX[suffix];
}

function sunAdapter(variant: SunVariantId, id: string, title: string): EngineAdapter<SunState> {
  const pieces = SUN_PIECES_BY_VARIANT[variant];
  const stickers = pieces.flatMap((p, piece) =>
    p.stickers.map((s, k) => ({
      piece,
      key: `${piece}:${k}`,
      colour: FACE_ORDER.indexOf(s.face),
      centre: polygonCentroid(s.verts),
      normal: s.normal,
    })),
  );
  return {
    id,
    title,
    app: 'sun',
    colours: FACE_ORDER.map((f) => `${f}#${FACE_COLORS[f].toString(16).padStart(6, '0')}`),
    tokens: TOKENS,
    inverse: Object.fromEntries(TOKENS.map((t) => [t, inverseToken(t)])),
    solved: () => SunState.solved(variant),
    apply(state, token) {
      const next = state.clone();
      return next.apply(BY_TOKEN.get(token)!) === null ? null : next;
    },
    stickers(state): StickerFrame[] {
      return stickers.map((s) => {
        const r = state.orientation(s.piece);
        return { key: s.key, colour: s.colour, centre: move(r, s.centre), normal: turn(r, s.normal) };
      });
    },
    decimals: 4,
    notes: [
      'no fixed core: whole-cube orientation is part of the state, as the app stores it',
      'tokens = legalMoves() set: 45, 90, 180 degree face turns (135 degree turns omitted, they are 45 + 90)',
    ],
  };
}

export const adapters: EngineAdapter<SunState>[] = [
  sunAdapter('standard', 'mf8-sun-cube', 'MF8 Sun Cube (122 pieces)'),
  sunAdapter('bandaged', 'mf8-sun-cube-bandaged', 'MF8 Bandaged Sun Cube (98 pieces)'),
];
