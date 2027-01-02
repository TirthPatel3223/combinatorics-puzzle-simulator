/**
 * The OS Cube (src/oscube): a 2x2x2 whose 24 tiles are pulled in or pushed out by magnets. A tile stands out when its rod
 * meets a like pole across the cut, so which tiles stand out follows from where the corners are. Never blocked.
 *
 * Tokens: the quarter turns of all six faces, both ways.
 *
 * Stickers: the 24 tiles, three on each corner, in the colour of the face they lie on when the cube is solved, carried by
 * the corner's rotation. A tile that stands out (`raised()`) is reported further out along its normal, so the shape of
 * the puzzle is the set of tiles that stand out.
 *
 * GOALS. The app calls the cube solved when every tile is in (`isFlat`), whatever the colours show; it also knows the
 * second solution with every tile out (`isRaised`) and says apart whether the colours match. So its goal is a shape, not a
 * colouring: every state of the flat shape is a goal by that test. The export's solved state is the one with matching
 * colours; the census has to be told that the goal here is the shape.
 */
import { FACE_LETTERS, FACES, type Move, OsCubeState, cornerSigns, turn } from '../../../../src/oscube/state';
import { formatMove } from '../../../../src/oscube/notation';
import { NORMALS } from '../../../../src/timemachine/geometry';
import type { Mat3, Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

const OUT = 0.15;
const MOVES = new Map<string, Move>(FACES.flatMap((face) => [turn(face, 1), turn(face, 3)]).map((m) => [formatMove(m), m]));
const TOKENS = [...MOVES.keys()];
const INVERSE: Record<string, string> = Object.fromEntries(TOKENS.map((t) => [t, t.endsWith("'") ? t.slice(0, -1) : `${t}'`]));
const mulVec = (m: Mat3, v: Vec3): Vec3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const faceOf = (n: Vec3): number => NORMALS.findIndex((f) => f[0] * n[0] + f[1] * n[1] + f[2] * n[2] > 0.5);

interface Tile {
  readonly corner: number;
  readonly axis: number;
  readonly colour: number;
  readonly centre: Vec3;
  readonly normal: Vec3;
}
const TILE_LIST: Tile[] = [];
for (let corner = 0; corner < 8; corner++) {
  const s = cornerSigns(corner);
  for (let axis = 0; axis < 3; axis++) {
    const normal: Vec3 = [axis === 0 ? s[0] : 0, axis === 1 ? s[1] : 0, axis === 2 ? s[2] : 0];
    TILE_LIST.push({ corner, axis, colour: faceOf(normal), centre: s.map((x, a) => (a === axis ? x : x * 0.5)) as unknown as Vec3, normal });
  }
}

export const adapter: EngineAdapter<OsCubeState> = {
  id: 'os-cube',
  title: 'OS Cube',
  app: 'oscube',
  colours: FACES.map((f) => `${FACE_LETTERS[f]}`),
  tokens: TOKENS,
  inverse: INVERSE,
  solved: () => OsCubeState.solved(),
  apply(state, token) {
    const next = state.clone();
    next.apply(MOVES.get(token)!);
    return next;
  },
  stickers(state): StickerFrame[] {
    const raised = state.raised();
    return TILE_LIST.map((t) => {
      const m = state.corners[t.corner];
      const normal = mulVec(m, t.normal);
      const flat = mulVec(m, t.centre);
      const out = raised[3 * t.corner + t.axis] ? OUT : 0;
      return { key: `${t.corner}:${t.axis}`, colour: t.colour, centre: [flat[0] + normal[0] * out, flat[1] + normal[1] * out, flat[2] + normal[2] * out], normal, part: 'tile' };
    });
  },
  notes: [
    'a 2x2x2 with all six faces; never blocked',
    'a tile that stands out is reported further out along its normal: the shape is the set of tiles that stand out',
    'GOAL BY SHAPE: the app calls the cube solved when every tile is in (isFlat), whatever the colours show; every state of the flat shape is a goal by that test',
    'the poles are those of config.ts (one of two layouts that fit the photo; which the real cube has is a guess there)',
  ],
};
