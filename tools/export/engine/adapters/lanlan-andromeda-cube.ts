/**
 * LanLan Andromeda Cube (src/andromeda): a 24-axis jumbling cube with spherical cuts and 116 moving pieces. A turn rotates every piece
 * inside one cut sphere and is possible only when no piece crosses that sphere (`AndromedaState.canTurn`). A turn stops at an angle where
 * the turned pieces' walls line up with a neighbouring axis's sphere; the engine lists those stops from the state (`AndromedaState.stops`).
 *
 * Tokens follow the app's notation (PeteTheGeek196's), with a prime for anticlockwise (the engine's `dir = -1`):
 *   `Ufr`  `Ufr2` `Ufr3`..  the 1st, 2nd.. numbered stop (a stop where two or more neighbouring axes line up) clockwise
 *   `Ufr*` `Ufr*2`..        the 1st, 2nd.. starred stop (only one neighbour lines up)
 *   `Ufr'` `Ufr2'` `Ufr*'`  the same anticlockwise
 * A stop beyond 180 degrees one way is the same rotation as a stop below 180 the other way, so only stops below 180 are tokens.
 */
import { CUT_CENTER, CUT_RADIUS, FACE_COLORS, CUBE_FACES } from '../../../../src/andromeda/config';
import { AXIS_COUNT, AXIS_NAMES, FACE_NORMAL, sphereCenter } from '../../../../src/andromeda/geometry';
import { PIECES, SHAPES } from '../../../../src/andromeda/pieces';
import { AndromedaModel, AndromedaState, type Stop, type TurnDir } from '../../../../src/andromeda/state';
import { type Vec3, mat3Vec } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

/** Highest numbered / starred stop index offered below 180 degrees in any state seen (checked by the scratch test). */
export const MAX_NUM = 6;
export const MAX_STAR = 6;

interface Tok {
  readonly axis: number;
  readonly dir: TurnDir;
  readonly star: boolean;
  readonly index: number;
}
const BY_TOKEN = new Map<string, Tok>();
const INVERSE: Record<string, string> = {};
for (let axis = 0; axis < AXIS_COUNT; axis++) {
  for (const star of [false, true]) {
    for (let index = 1; index <= (star ? MAX_STAR : MAX_NUM); index++) {
      const base = AXIS_NAMES[axis] + (star ? '*' : '') + (index > 1 ? String(index) : '');
      BY_TOKEN.set(base, { axis, dir: 1, star, index });
      BY_TOKEN.set(`${base}'`, { axis, dir: -1, star, index });
      INVERSE[base] = `${base}'`;
      INVERSE[`${base}'`] = base;
    }
  }
}
const TOKENS = [...BY_TOKEN.keys()];

/** The engine's stop list below 180 degrees per (state, axis, direction): the engine caches per state too. */
function stopsBelowHalf(state: AndromedaState, axis: number, dir: TurnDir): readonly Stop[] {
  return state.stops(axis, dir).filter((s) => Math.abs(s.angle) < Math.PI - 1e-6);
}

/** The turn a token means in `state` (the engine's own stop list, numbered and starred as in notation.ts), or null. */
export function turnFor(state: AndromedaState, tok: Tok): Stop | null {
  if (!state.canTurn(tok.axis)) return null;
  const of = stopsBelowHalf(state, tok.axis, tok.dir).filter((s) => s.unlocks.length < 2 === tok.star);
  return of[tok.index - 1] ?? null;
}

// -- stickers -----------------------------------------------------------------------------------------------------------
/**
 * Sticker centre of a shape on one of its cube faces, in the shape's own frame: the centroid of the shape's cell on that face (a grid
 * over the face, kept where the point is inside every cut sphere the shape is inside and outside every one it is outside, exactly the
 * shape definition in pieces.ts).
 */
const GRID = 600;
function cellCentroid(shapeIndex: number, face: (typeof CUBE_FACES)[number]): Vec3 {
  const shape = SHAPES[shapeIndex];
  const n = FACE_NORMAL[face];
  const ax = n.findIndex((x) => x !== 0);
  const [u, v] = [0, 1, 2].filter((i) => i !== ax);
  let sum: Vec3 = [0, 0, 0];
  let count = 0;
  for (let a = 0; a < GRID; a++) {
    for (let b = 0; b < GRID; b++) {
      const p: [number, number, number] = [0, 0, 0];
      p[ax] = n[ax];
      p[u] = -1 + (2 * (a + 0.5)) / GRID;
      p[v] = -1 + (2 * (b + 0.5)) / GRID;
      const d = (k: number): number => {
        const c = sphereCenter(k);
        return Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - CUT_RADIUS;
      };
      if (shape.inside.every((k) => d(k) <= 0) && shape.outside.every((k) => d(k) >= 0)) {
        sum = [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]];
        count++;
      }
    }
  }
  if (count < 50) throw new Error(`${shape.kind}: cell on face ${face} has only ${count} grid points`);
  return [sum[0] / count, sum[1] / count, sum[2] / count];
}

const unit = (v: Vec3): Vec3 => {
  const k = Math.hypot(...v);
  return [v[0] / k, v[1] / k, v[2] / k];
};

/**
 * Per shape: its stickers in the shape's frame. A shape with a single sticker (petal, leaf) is not fixed by one centre and normal: it is
 * not symmetric about that normal, and the turn about the normal decides what it blocks later. So those get a tangent (from the face
 * centre to the sticker centre, which is nonzero there). Shapes with two or more stickers are fixed by their sticker normals.
 */
const SHAPE_STICKERS = SHAPES.map((shape, i) =>
  shape.faces.map((face) => {
    const normal = FACE_NORMAL[face];
    const centre = cellCentroid(i, face);
    let tangent: Vec3 | undefined;
    if (shape.faces.length === 1) {
      const h = centre[0] * normal[0] + centre[1] * normal[1] + centre[2] * normal[2];
      const t: Vec3 = [centre[0] - h * normal[0], centre[1] - h * normal[1], centre[2] - h * normal[2]];
      if (Math.hypot(...t) < 0.05) throw new Error(`${shape.kind}: sticker centre is on the face axis`);
      tangent = unit(t);
    }
    return { centre, normal, tangent };
  }),
);

const STICKERS = PIECES.flatMap((p, piece) =>
  SHAPE_STICKERS[p.shape].map((s, k) => ({
    piece,
    key: `${piece}:${k}`,
    colour: CUBE_FACES.indexOf(p.stickers[k].color),
    ...s,
  })),
);

/** One engine model for every state: its orientation table interns poses, so equal poses have equal ids. */
const MODEL = new AndromedaModel();

const samePoses = (a: AndromedaState, b: AndromedaState): boolean => a.pose.every((p, i) => p === b.pose[i]);

export const adapter: EngineAdapter<AndromedaState> = {
  id: 'lanlan-andromeda-cube',
  title: 'LanLan Andromeda Cube',
  app: 'andromeda',
  colours: CUBE_FACES.map((f) => FACE_COLORS[f]),
  tokens: TOKENS,
  inverse: INVERSE,
  solved: () => AndromedaState.solved(MODEL),
  apply(state, token) {
    const tok = BY_TOKEN.get(token)!;
    const turn = turnFor(state, tok);
    if (!turn) return null;
    const next = state.clone();
    next.apply(turn, false);
    // The engine's stops are not symmetric: a state off the cube grid can reach a stop with no stop back under the inverse token.
    // Keep a turn only when the inverse token turns it back exactly, so every move has an inverse move (rule 2).
    const back = turnFor(next, BY_TOKEN.get(INVERSE[token])!);
    if (!back) return null;
    const undone = next.clone();
    undone.apply(back, false);
    if (!samePoses(undone, state)) return null;
    return next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const m = state.matrix(s.piece);
      const f: StickerFrame = { key: s.key, colour: s.colour, centre: mat3Vec(m, s.centre), normal: mat3Vec(m, s.normal) };
      return s.tangent ? { ...f, tangent: mat3Vec(m, s.tangent) } : f;
    });
  },
  notes: [
    `24 axes (the snub-cube vertices, cut spheres of radius ${CUT_RADIUS} centred ${CUT_CENTER} out); tokens in the app's notation: numbered stop k (stop where two or more neighbours line up) and starred stop k (one neighbour), clockwise / anticlockwise (prime), only stops below 180 degrees (a stop beyond 180 one way is a stop below 180 the other way)`,
    "a turn is blocked exactly when AndromedaState.canTurn is false (some piece crosses the cut sphere); the stop list is the engine's own (AndromedaState.stops) so a token is a different angle in a shape-shifted state (the harness splits it into several moves)",
    'a stop is kept only if the inverse token undoes it exactly (the engine can offer a stop with no stop back)',
    '116 moving pieces: 8 corners (3 stickers), 24 wings (2), 12 midges (2), 24 wedges (2), 24 petals (1), 24 leaves (1) = 192 stickers; sticker centre = centroid of the piece cell on its cube face, carried by the piece pose matrix, normal = face normal; the round core shows no sticker and is fixed in the engine',
    'tangent (rule 3) only for the one-sticker petals and leaves, which are not symmetric about their sticker normal; pieces with 2-3 stickers are fixed by their sticker normals',
    'no hidden state: the whole state is one orientation per piece',
  ],
};
