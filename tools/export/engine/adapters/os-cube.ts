/**
 * The OS Cube (src/oscube): a 2x2x2 whose 24 tiles are pulled in or pushed out by magnets. A tile stands out when its rod
 * meets a like pole across the cut. Never blocked.
 *
 * Tokens: the quarter turns of all six faces, both ways.
 *
 * Stickers: the 24 tiles, three on each corner, in the colour of the face they lie on when the cube is solved, carried by
 * the corner's rotation. So the export is a plain 2x2x2.
 *
 * Whether a tile stands out is NOT part of the frames. It follows from the poles of the magnets, which the colours do not
 * show and which differ between tiles of one colour, so the set of tiles that stand out is not a shape in the harness's
 * sense: two states with the same tiles out can differ in which tiles a turn pushes out next. (A first version reported
 * raised tiles further out; the harness answered with 4,788 findings that a move's effect did not follow from the shape.)
 * Which tiles stand out is a function of where the corners are, so it adds no states to the 2x2x2's.
 *
 * GOALS. The app calls the cube solved when every tile is in (`isFlat`), whatever the colours show; it also knows the
 * second solution with every tile out (`isRaised`) and says apart whether the colours match. So the app's goal is a set of
 * states that the colours do not define. The export's solved state is the one with matching colours; the poles are given
 * in the notes for whoever wants to count the flat states.
 */
import { POLES } from '../../../../src/oscube/config';
import { FACE_LETTERS, FACES, type Move, OsCubeState, cornerSigns, turn } from '../../../../src/oscube/state';
import { formatMove } from '../../../../src/oscube/notation';
import { NORMALS } from '../../../../src/timemachine/geometry';
import type { Mat3, Vec3 } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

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
    return TILE_LIST.map((t) => {
      const m = state.corners[t.corner];
      return { key: `${t.corner}:${t.axis}`, colour: t.colour, centre: mulVec(m, t.centre), normal: mulVec(m, t.normal), part: 'tile' };
    });
  },
  notes: [
    'a 2x2x2 with all six faces; never blocked',
    'which tiles stand out is not exported: it follows from the magnets, not from the colours or the places, and adds no states',
    'GOAL BY A HIDDEN RULE: the app calls the cube solved when every tile is in (isFlat), whatever the colours show',
    `poles by home corner (signs x,y,z -> poles of its x, y, z tile), from src/oscube/config.ts: ${JSON.stringify(POLES)}`,
    'the poles are one of two layouts that fit the photo; which the real cube has is a guess there',
  ],
};
