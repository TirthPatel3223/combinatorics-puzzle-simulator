/**
 * Oskar's / CubeTwist Geared 5x5x5 (src/gear5): 12 tokens, X2 and X2' for the six faces, never blocked (one shape).
 *
 * The engine keeps, for each of 98 pieces, a slot (grid cell) and an exact cube-group orientation. A turn X2 moves the
 * outer layer by 180 degrees and the adjacent inner layer by 90 degrees, and in that inner layer flips every wing 180
 * degrees in place about its own diagonal axle. A wing's slot therefore does NOT follow its orientation alone: its
 * orientation is (rotation of the slot) x (flip about the slot's own centre).
 *
 * Frames: for a piece with home cell C0, current slot cell C and orientation delta = ori * homeOri^T, a sticker with home
 * normal n sits at C + delta (n / 2) with normal delta n, i.e. the slot's centre plus the rotated offset, which is
 * exact for ordinary pieces (delta C0 = C) and also right for flipped wings (rotation about the slot centre).
 * Stickers: 150 (8 corners x 3, 12 midges x 2, 24 wings x 2, 24 xcentres, 24 tcentres, 6 centres).
 */
import { COLORS } from '../../../../src/gear5/config';
import { FACES, PIECE_SLOTS } from '../../../../src/gear5/geometry';
import { Gear5State } from '../../../../src/gear5/state';
import { formatMove, type Move } from '../../../../src/gear5/notation';
import { mat3Mul, mat3Transpose, mat3Vec, type Mat3, type Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

const MOVES: Move[] = FACES.flatMap((face) => ([1, -1] as const).map((steps) => ({ face, steps })));
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m), m]));
const TOKENS = [...BY_TOKEN.keys()];

const STICKERS = PIECE_SLOTS.flatMap((slot) =>
  slot.stickers.map((s, k) => ({ piece: slot.id, key: `${slot.id}:${k}`, colour: FACES.indexOf(s.face), normal: s.normal })),
);
const HOME_T: Mat3[] = PIECE_SLOTS.map((s) => mat3Transpose(s.homeOri));

export const adapter: EngineAdapter<Gear5State> = {
  id: 'gear-5x5',
  title: 'Gear 5x5x5 (CubeTwist, Oskar van Deventer)',
  app: 'gear5',
  colours: FACES.map((f) => `${f}:${COLORS[f].toString(16).padStart(6, '0')}`),
  tokens: TOKENS,
  inverse: Object.fromEntries(TOKENS.map((t) => [t, t.endsWith("'") ? t.slice(0, -1) : `${t}'`])),
  solved: () => Gear5State.solved(),
  apply(state, token) {
    const m = BY_TOKEN.get(token);
    if (!m) throw new Error(`unknown token ${token}`);
    return state.apply(m); // returns a new state, never mutates
  },
  stickers(state): StickerFrame[] {
    const delta = state.pieces.map((p) => mat3Mul(p.ori, HOME_T[p.pieceId]));
    return STICKERS.map((s) => {
      const p = state.pieces[s.piece];
      const c = PIECE_SLOTS[p.slot].grid;
      const d = delta[s.piece];
      const rn = mat3Vec(d, s.normal);
      return {
        key: s.key,
        colour: s.colour,
        centre: [c[0] + rn[0] / 2, c[1] + rn[1] / 2, c[2] + rn[2] / 2] as Vec3,
        normal: rn,
      };
    });
  },
  notes: [
    'tokens X2 / X2 prime only (90 degree outer turns jam the gears); X4 is two X2, not a token',
    'wings flip in place about their own diagonal axle: sticker centre = slot centre + rotated offset',
    'single-sticker centre pieces carry no tangent (square sticker, half turn looks the same); nothing hidden changes later moves',
  ],
};
