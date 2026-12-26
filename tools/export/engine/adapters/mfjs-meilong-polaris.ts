/**
 * MFJS MeiLong Polaris Cube (src/polaris): 60 degree corner-cap twists (lowercase) and 120 degree Skewb half turns
 * (uppercase), the latter blocked unless every cap on the cut belt is at 60 mod 120 degrees.
 */
import { FACE_COLORS, FACE_IDS, type FaceId } from '../../../../src/polaris/config';
import { CORNERS, FACE_NORMAL, type TurnName } from '../../../../src/polaris/geometry';
import { type Notated, labelFor, turnFor } from '../../../../src/polaris/notation';
import { type PolarisPiece, buildModel } from '../../../../src/polaris/pieces';
import { PolarisState } from '../../../../src/polaris/state';
import type { Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, polygonCentroid, turn } from '../helpers';

const MODEL = buildModel();

/** Sticker polygons in each piece prototype's own frame (the one pieces.ts documents), keyed by local face. */
const CENTRE_POLY: Record<string, Vec3[]> = {
  // Star on +z: centroid is the face centre (the star is 4-fold symmetric about it).
  F: [[0, 0, 1]],
};
// Prototype corner at UFR. z=1 face: x >= (y+1)/5 and y >= (x+1)/5, inside the unit square; the other two faces are
// the 3-fold images about the body diagonal (a,b,c) -> (c,a,b) and (a,b,c) -> (b,c,a).
const CORNER_POLY: Record<string, Vec3[]> = {
  F: [[0.25, 0.25, 1], [1, 0.4, 1], [1, 1, 1], [0.4, 1, 1]],
  R: [[1, 0.25, 0.25], [1, 1, 0.4], [1, 1, 1], [1, 0.4, 1]],
  U: [[0.25, 1, 0.25], [0.4, 1, 1], [1, 1, 1], [1, 1, 0.4]],
};
// Prototype edge triangle at UFR's U-F edge: 3x+y >= 1 and -5x+y+1 >= 0 on z=1 (and the same on y=1 with z).
const EDGE_POLY: Record<string, Vec3[]> = {
  F: [[0, 1, 1], [0.4, 1, 1], [0.25, 0.25, 1]],
  U: [[0, 1, 1], [0.4, 1, 1], [0.25, 1, 0.25]],
};
const POLY = [CENTRE_POLY, CORNER_POLY, EDGE_POLY];

const STICKERS = MODEL.pieces.flatMap((p: PolarisPiece) =>
  p.stickers.map((s, k) => ({
    piece: p.id,
    key: `${p.id}:${k}`,
    colour: FACE_IDS.indexOf(s.color as FaceId),
    centre: polygonCentroid(POLY[p.shape][s.localFace]),
    normal: FACE_NORMAL[s.localFace],
  })),
);

interface Tok {
  readonly turn: TurnName;
  readonly dir: 1 | -1;
  readonly degrees: number;
}
const MOVES: Tok[] = CORNERS.flatMap((c) => [
  { turn: c.twistName as TurnName, dir: 1 as const, degrees: 60 },
  { turn: c.twistName as TurnName, dir: -1 as const, degrees: 60 },
  { turn: c.name as TurnName, dir: 1 as const, degrees: 120 },
  { turn: c.name as TurnName, dir: -1 as const, degrees: 120 },
]);
const BY_TOKEN = new Map(MOVES.map((m) => [labelFor(m.turn, m.dir, m.degrees), m]));
const TOKENS = [...BY_TOKEN.keys()];

export const adapter: EngineAdapter<PolarisState> = {
  id: 'mfjs-meilong-polaris',
  title: 'MFJS MeiLong Polaris Cube',
  app: 'polaris',
  colours: FACE_IDS.map((f) => FACE_COLORS[f]),
  tokens: TOKENS,
  inverse: Object.fromEntries(TOKENS.map((t) => [t, t.endsWith("'") ? t.slice(0, -1) : `${t}'`])),
  solved: () => PolarisState.solved(MODEL),
  apply(state, token) {
    const m: Notated = BY_TOKEN.get(token)!;
    if (!state.canTurn(m.turn)) return null;
    const next = state.clone();
    next.apply(turnFor(m.turn, m.dir, m.degrees));
    return next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const r = state.matrix(s.piece);
      return { key: s.key, colour: s.colour, centre: move(r, s.centre), normal: turn(r, s.normal) };
    });
  },
  notes: [
    'tokens: lowercase = 60 degree corner-cap twist (ufr, ufr\'), uppercase = 120 degree Skewb half turn (UFR, UFR\'); all 8 corners',
    'Skewb turns are blocked by the engine\'s own turnCheck (canTurn) unless the equatorial belt is at 60 mod 120 degrees',
    'no fixed core: whole-cube orientation is part of the state, as the app stores it (UFR and DBL\' differ by a reorientation)',
    'sticker centres are the centroids of the prototype sticker polygons derived from pieces.ts sample regions and the documented cut planes',
    'star centres are 4-fold symmetric (isSolved ignores their spin), so no tangent and no hidden state',
  ],
};
