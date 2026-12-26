/**
 * Pitcher Insanity Cube (src/insanity): a jumbling cube with six tilted cut planes (one D3 orbit). A turn rotates the cap
 * beyond one cut plane and is possible only when no piece straddles that plane and the swept turn is collision free
 * (`InsanityState.turnCheck`). The app offers a turn only at its "stops": angles where the turned cap lines up with a
 * neighbouring cut again or returns inside the cube box (`InsanityState.stops(axis, dir)`, computed from the state).
 *
 * Tokens (the app's stop-indexed notation): `U`, `U2`, `U3`.. the 1st, 2nd, 3rd.. stop clockwise (engine dir = +1, negative
 * right-handed angle); `U'`, `U2'`.. the same anticlockwise. Axes L, U, F, B, D, R. The stop list is read from the engine for
 * the state (never recomputed here); a token whose stop does not exist in a state is not legal there. All stops are kept,
 * including the ones beyond 180 degrees (they differ from the opposite short turn in the swept path, so legality can differ).
 *
 * The engine's stops are not exactly symmetric (clustering, the scan window edges), so a stop is kept only when the same-index
 * stop the other way turns the cap exactly back (the inverse token undoes the move, rule 2); otherwise it is reported blocked.
 *
 * Frames: each piece is a rigid body with an interned SO(3) pose (`InsanityState.matrix`); a sticker's centre is the centroid
 * of its polygon on the cube face and its normal the face normal, both turned by the piece pose. Every piece has at least two
 * stickers on different faces, so the pose is fixed by the frames and no tangent is needed. The hidden core is stationary and
 * carries no state; there is no other hidden state. No fixed outer frame: stickers are reported as the app stores them.
 */
import { FACE_COLORS, FACE_ORDER, AXIS_ORDER, type AxisFaceId } from '../../../../src/insanity/config';
import { INSANITY_PIECES } from '../../../../src/insanity/pieces';
import { InsanityState } from '../../../../src/insanity/state';
import type { AxisStop } from '../../../../src/insanity/state';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, polygonCentroid, turn } from '../helpers';

/** Most stops in one direction considered per axis (the scratch test records the most the engine ever offers). */
export const MAX_STOP_INDEX = 6;

interface Tok {
  readonly axis: AxisFaceId;
  readonly index: number;
  readonly dir: 1 | -1;
}
const BY_TOKEN = new Map<string, Tok>();
const INVERSE: Record<string, string> = {};
for (const axis of AXIS_ORDER) {
  for (let index = 1; index <= MAX_STOP_INDEX; index++) {
    const base = axis + (index > 1 ? String(index) : '');
    BY_TOKEN.set(base, { axis, index, dir: 1 });
    BY_TOKEN.set(`${base}'`, { axis, index, dir: -1 });
    INVERSE[base] = `${base}'`;
    INVERSE[`${base}'`] = base;
  }
}
const TOKENS = [...BY_TOKEN.keys()];

const STICKERS = INSANITY_PIECES.flatMap((p, piece) =>
  p.stickers.map((s, k) => ({
    piece,
    key: `${piece}:${k}`,
    colour: FACE_ORDER.indexOf(s.face),
    centre: polygonCentroid(s.verts),
    normal: s.normal,
  })),
);

/** Whether two states hold the same poses (within drift). */
function samePoses(a: InsanityState, b: InsanityState): boolean {
  for (let i = 0; i < INSANITY_PIECES.length; i++) {
    const m = a.matrix(i);
    const n = b.matrix(i);
    for (let j = 0; j < 9; j++) if (Math.abs(m[j] - n[j]) > 1e-4) return false;
  }
  return true;
}

function stopFor(state: InsanityState, tok: Tok): AxisStop | null {
  return state.stops(tok.axis, tok.dir)[tok.index - 1] ?? null;
}

export const adapter: EngineAdapter<InsanityState> = {
  id: 'pitcher-insanity-cube',
  title: 'Pitcher Insanity Cube',
  app: 'insanity',
  colours: FACE_ORDER.map((f) => `${f}#${FACE_COLORS[f].toString(16).padStart(6, '0')}`),
  tokens: TOKENS,
  inverse: INVERSE,
  solved: () => InsanityState.solved(),
  apply(state, token) {
    const tok = BY_TOKEN.get(token)!;
    const stop = stopFor(state, tok);
    if (!stop) return null;
    const next = state.clone();
    try {
      next.apply({ axis: tok.axis, angle: stop.angle });
    } catch {
      return null; // blocked (the engine's own turn check)
    }
    // keep the move only if the inverse token turns it exactly back
    const back = stopFor(next, BY_TOKEN.get(INVERSE[token])!);
    if (!back) return null;
    const check = next.clone();
    try {
      check.apply({ axis: tok.axis, angle: back.angle });
    } catch {
      return null;
    }
    if (!samePoses(check, state)) return null;
    return next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const r = state.matrix(s.piece);
      return { key: s.key, colour: s.colour, centre: move(r, s.centre), normal: turn(r, s.normal) };
    });
  },
  decimals: 4,
  notes: [
    'tokens = stop-indexed turns (axis, direction, k-th stop), stops from InsanityState.stops, up to index ' + MAX_STOP_INDEX,
    'a move is kept only when the same-index stop the other way undoes it exactly (rule 2)',
    'no fixed core frame: whole-cube orientation is part of the state, as the app stores it',
  ],
};
