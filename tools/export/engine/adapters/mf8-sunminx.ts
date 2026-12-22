/** MF8 Sunminx (src/sunminx): 12 faces turning in tenths, a face blocked when a piece lies across its ball. */
import { FACE_COLORS } from '../../../../src/sunminx/config';
import { GROUP } from '../../../../src/megaminx/geometry';
import { FACES, FACE_COUNT, signature } from '../../../../src/sunminx/geometry';
import { formatMove } from '../../../../src/sunminx/notation';
import { PIECES, SHAPES, shapeSamples } from '../../../../src/sunminx/pieces';
import { type Move, SunminxState, invertMove } from '../../../../src/sunminx/state';
import { type Vec3, add, dot, scale } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, turn } from '../helpers';

const MOVES: Move[] = Array.from({ length: FACE_COUNT }, (_, face) => ([1, -1] as const).map((k) => ({ face, k }))).flat();
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m), m]));

/**
 * Every shape's middle, put on the plane of each of its faces: a point that moves with the sticker. The middle is sampled, so it is
 * averaged over the turns that carry the shape to itself: otherwise a face centre turned by a fifth would count as moved.
 */
const CENTRES = SHAPES.map((shape, s) => {
  const same = GROUP.filter((g) => signature(move(g, shape.seed)) === signature(shape.seed));
  const sum = same.reduce((a, g) => add(a, move(g, shapeSamples()[s].centre)), [0, 0, 0] as Vec3);
  const c = scale(sum, 1 / same.length);
  return shape.faces.map((f) => add(c, scale(FACES[f].n, 1 - dot(FACES[f].n, c))));
});
const STICKERS = PIECES.flatMap((p, piece) =>
  p.colors.map((colour, k) => ({ piece, key: `${piece}:${k}`, colour, centre: CENTRES[p.shape][k], normal: FACES[SHAPES[p.shape].faces[k]].n })),
);

export const adapter: EngineAdapter<SunminxState> = {
  id: 'mf8-sunminx',
  title: 'MF8 Sunminx',
  app: 'sunminx',
  colours: FACE_COLORS,
  tokens: [...BY_TOKEN.keys()],
  inverse: Object.fromEntries(MOVES.map((m) => [formatMove(m), formatMove(invertMove(m))])),
  solved: () => SunminxState.solved(),
  apply(state, token) {
    const next = state.clone();
    return next.apply(BY_TOKEN.get(token)!) === null ? null : next;
  },
  stickers: (state): StickerFrame[] =>
    STICKERS.map((s) => {
      const r = state.orientation(s.piece);
      return { key: s.key, colour: s.colour, centre: move(r, s.centre), normal: turn(r, s.normal) };
    }),
  notes: ['tokens: tenth turns of the 12 faces, both ways', 'hidden plastic never blocks a turn and has no sticker, so it is not exported'],
};
