/**
 * The Maltese Gear Cube (src/maltese): a quarter turn of a face takes the middle ring beside it 45 degrees along, so
 * centres and edges trade places in that ring and the gears tilt. It changes shape and is never blocked.
 *
 * Tokens: the quarter turns of the six faces, both ways (a face comes back after eight).
 *
 * Stickers are given on the prototypes and carried by `state.matrix(piece)`: corners in the octant UFR, the others in the
 * frame of their slot (z outwards). A centre has one sticker and no tangent (its square looks the same turned in place), an
 * edge two, on the two slopes of its ridge, a gear one cap with a tangent (it must lie flat to be solved). Gears of one
 * colour are alike.
 */
import { CORNER_SLOTS, FACES, FACE_NORMAL, type Face } from '../../../../src/maltese/geometry';
import { CUBE_GROUP, PIECES } from '../../../../src/maltese/model';
import { MalteseState } from '../../../../src/maltese/state';
import { type Vec3, dot, mat3Vec } from '../../../../src/puzzle/vec';
import type { EngineAdapter } from '../adapter';
import { type PlainSticker, plainAdapter } from '../plain';

interface Turn {
  readonly face: Face;
  readonly dir: 1 | -1;
}
const S = Math.SQRT1_2;
const CORNER: readonly { centre: Vec3; normal: Vec3 }[] = [
  { centre: [0.72, 1, 0.72], normal: [0, 1, 0] },
  { centre: [0.72, 0.72, 1], normal: [0, 0, 1] },
  { centre: [1, 0.72, 0.72], normal: [1, 0, 0] },
];

export const adapter: EngineAdapter<MalteseState> = plainAdapter<MalteseState, Turn>({ id: 'maltese-gear-cube', title: 'Maltese Gear Cube', app: 'maltese' }, () => {
  const colour = (f: Face) => FACES.indexOf(f);
  const stickers: PlainSticker[] = PIECES.flatMap((p): PlainSticker[] => {
    if (p.kind === 'corner') {
      const g = CUBE_GROUP.elements[p.homeOri];
      return CORNER.map((s) => ({ piece: p.id, colour: FACES.findIndex((f) => dot(FACE_NORMAL[f], mat3Vec(g, s.normal)) > 0.99), centre: s.centre, normal: s.normal, part: 'corner' }));
    }
    if (p.kind === 'centre') return [{ piece: p.id, colour: colour(p.colors[0]), centre: [0, 0, 1], normal: [0, 0, 1], part: 'centre' }];
    if (p.kind === 'edge')
      return [
        { piece: p.id, colour: colour(p.colors[0]), centre: [0, 0.3, 1], normal: [0, S, S], part: 'edge' },
        { piece: p.id, colour: colour(p.colors[1]), centre: [0, -0.3, 1], normal: [0, -S, S], part: 'edge' },
      ];
    return [{ piece: p.id, colour: colour(p.colors[0]), centre: [0, 0, 1], normal: [0, 0, 1], tangent: [1, 0, 0], part: 'gear' }];
  });
  return {
    colours: FACES.map((f) => `${f}`),
    stickers,
    solved: () => MalteseState.solved(),
    clone: (s) => s.clone(),
    play: (s, m) => s.applyQuarter(m.face, m.dir),
    pose: (s, piece) => s.matrix(piece),
    moves: FACES.flatMap((face) => ([1, -1] as const).map((dir): Turn => ({ face, dir }))),
    name: (m) => `${m.face}${m.dir < 0 ? "'" : ''}`,
    invert: (m) => ({ face: m.face, dir: m.dir === 1 ? -1 : 1 }),
    notes: [
      `${CORNER_SLOTS.length} corners, 6 centres, 12 edges, 24 gears; centres and edges trade places in the ring that follows a face by 45 degrees`,
      'a centre carries no tangent, a gear carries one; gears of one colour are alike',
    ],
  };
});
