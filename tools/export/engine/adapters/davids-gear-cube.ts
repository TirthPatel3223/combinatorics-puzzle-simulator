/**
 * David's Gear Cube (src/david): a 2x2x2 of octants, each with a corner gear, three centre sectors and three half-edge
 * posts. A face turn takes the four octants of its half a quarter turn; G twists all eight corner gears by 120 degrees and
 * all six centre gears by 90 degrees the other way, the posts stand still. Never blocked.
 *
 * Tokens: the quarter turns of all six faces and G, each both ways. The app's buttons turn U, F and L only, which holds the
 * corner DBR still; the engine's `applyFaceQuarter` turns any face, and the other three are listed so that no action is
 * left out to pin one way of holding the puzzle.
 *
 * Stickers are given on the prototypes (all built in the octant UFR) and carried by `state.matrix(piece)`: three on a
 * corner gear, one on a centre sector, two on a half-edge post. The four sectors of a centre gear carry one colour and are
 * alike, as the engine's solved test says.
 */
import { FACES, FACE_NORMAL, type Face } from '../../../../src/david/geometry';
import { CUBE_GROUP, PIECES } from '../../../../src/david/model';
import { DavidState } from '../../../../src/david/state';
import { type Vec3, dot, mat3Vec } from '../../../../src/puzzle/vec';
import type { EngineAdapter } from '../adapter';
import { type PlainSticker, plainAdapter } from '../plain';

interface Turn {
  readonly token: Face | 'G';
  readonly dir: 1 | -1;
}
const PROTO: Record<string, readonly { centre: Vec3; normal: Vec3 }[]> = {
  corner: [
    { centre: [0.72, 1, 0.72], normal: [0, 1, 0] },
    { centre: [0.72, 0.72, 1], normal: [0, 0, 1] },
    { centre: [1, 0.72, 0.72], normal: [1, 0, 0] },
  ],
  centre: [{ centre: [0.22, 0.22, 1], normal: [0, 0, 1] }],
  edge: [
    { centre: [0.72, 0.3, 1], normal: [0, 0, 1] },
    { centre: [1, 0.3, 0.72], normal: [1, 0, 0] },
  ],
};

export const adapter: EngineAdapter<DavidState> = plainAdapter<DavidState, Turn>({ id: 'davids-gear-cube', title: "David's Gear Cube", app: 'david' }, () => {
  const stickers: PlainSticker[] = PIECES.flatMap((p) =>
    PROTO[p.kind].map((s) => {
      const at = mat3Vec(CUBE_GROUP.elements[p.homeOri], s.normal);
      return { piece: p.id, colour: FACES.findIndex((f) => dot(FACE_NORMAL[f], at) > 0.99), centre: s.centre, normal: s.normal, part: p.kind };
    }),
  );
  return {
    colours: FACES.map((f) => `${f}`),
    stickers,
    solved: () => DavidState.solved(),
    clone: (s) => s.clone(),
    play: (s, m) => (m.token === 'G' ? s.applyGearStep(m.dir) : s.applyFaceQuarter(m.token, m.dir)),
    pose: (s, piece) => s.matrix(piece),
    moves: [...FACES, 'G' as const].flatMap((token) => ([1, -1] as const).map((dir): Turn => ({ token, dir }))),
    name: (m) => `${m.token}${m.dir < 0 ? "'" : ''}`,
    invert: (m) => ({ token: m.token, dir: m.dir === 1 ? -1 : 1 }),
    notes: [
      'all six faces turn (the app shows U, F and L, which holds DBR still), and G runs the gears',
      '8 corner gears with 3 stickers, 24 centre sectors with 1 (the four of a face alike), 24 half-edge posts with 2',
    ],
  };
});
