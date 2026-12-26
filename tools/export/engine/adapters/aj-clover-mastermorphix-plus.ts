/**
 * AJ Clover Mastermorphix Plus (src/ajmorphix): 12 discs on the axes of a triakis tetrahedron, 58 moving pieces and a
 * fixed frame with the four corners (88 stickers), jumbling and shape-shifting.
 *
 * A turn of a disc carries every piece inside its sphere; it is possible only if no piece straddles the sphere
 * (AjMorphixState.canTurn), and only at an angle the engine lists as a stop (AjMorphixState.stops), where the turned
 * cuts line up with a neighbouring disc's.
 *
 * Tokens: fixed signed angles, not "the next stop": the stop list depends on the state, so next-stop-clockwise and
 * next-stop-anticlockwise are not inverses of each other. The angle set is the stop angles the engine produced in long
 * random walks from solved, on each of the 12 discs. A token is legal in a state exactly when the engine lists a stop of
 * that disc at that signed angle.
 */

import { AXIS_COUNT, AXIS_NAMES, FACE_NAMES, FACE_NORMAL, FACE_WORDS } from '../../../../src/ajmorphix/geometry';
import { FRAME, PIECES, SHAPES } from '../../../../src/ajmorphix/pieces';
import { AjMorphixModel, AjMorphixState } from '../../../../src/ajmorphix/state';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, turn as rotate } from '../helpers';

const MODEL = new AjMorphixModel();
const DEG = 180 / Math.PI;

/** Stop angles (radians, positive), exact from the axes: arccos(7/18), arccos(-5/6) and what they leave of a full turn. */
const J = Math.acos(7 / 18);
const K = Math.acos(-5 / 6);
const JUMBLE = [J, K - J, 2 * J, K];
const fmt = (a: number): string => (Math.round(a * DEG * 100) / 100).toString();

interface Tok { readonly axis: number; readonly angle: number /* signed, radians, in (-pi, pi] */ }
const TOKS = new Map<string, Tok>();
const inverse: Record<string, string> = {};
for (let axis = 0; axis < AXIS_COUNT; axis++) {
  for (const a of JUMBLE) {
    const plus = `${AXIS_NAMES[axis]}[${fmt(a)}]`;
    const minus = `${AXIS_NAMES[axis]}[-${fmt(a)}]`;
    TOKS.set(plus, { axis, angle: a });
    TOKS.set(minus, { axis, angle: -a });
    inverse[plus] = minus;
    inverse[minus] = plus;
  }
}

/** Signed angle of a stop measured anticlockwise, in (-pi, pi]. */
function signed(angle: number): number {
  let a = angle % (2 * Math.PI);
  if (a > Math.PI + 1e-9) a -= 2 * Math.PI;
  if (a <= -Math.PI + 1e-9) a += 2 * Math.PI;
  return a;
}

// stops(axis, 1) per state and disc, computed once however many tokens ask
const STOPS = new WeakMap<AjMorphixState, Map<number, ReturnType<AjMorphixState['stops']>>>();
function stopsOf(state: AjMorphixState, axis: number) {
  let per = STOPS.get(state);
  if (!per) STOPS.set(state, (per = new Map()));
  let s = per.get(axis);
  if (!s) per.set(axis, (s = state.stops(axis, 1)));
  return s;
}

// Stickers: a piece's stickered faces carry the piece's colour; the sticker centre is the piece's reference point (rigid
// with the piece), the normal the flat face normal of the tetrahedron, both carried by the piece's world orientation.
const STICKERS = PIECES.flatMap((p, piece) =>
  piece === FRAME ? [] : SHAPES[p.shape].faces.map((f, k) => ({ piece, key: `${piece}:${k}`, colour: p.colors[k], centre: SHAPES[p.shape].seed, normal: FACE_NORMAL[f] })),
);

export const adapter: EngineAdapter<AjMorphixState> = {
  id: 'aj-clover-mastermorphix-plus',
  title: 'AJ Clover Mastermorphix Plus',
  app: 'ajmorphix',
  colours: FACE_NAMES.map((n) => FACE_WORDS[n]),
  tokens: [...TOKS.keys()],
  inverse,
  solved: () => AjMorphixState.solved(MODEL),
  apply(state, token) {
    const tok = TOKS.get(token)!;
    if (!state.canTurn(tok.axis)) return null;
    const stop = stopsOf(state, tok.axis).find((s) => Math.abs(signed(s.turn.angle) - tok.angle) < 1e-3);
    if (!stop) return null;
    const next = state.clone();
    next.apply(stop.turn);
    return next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const m = state.matrix(s.piece);
      return { key: s.key, colour: s.colour, centre: move(m, s.centre as never), normal: rotate(m, s.normal as never) };
    });
  },
  notes: [
    'tokens: 12 discs x {+-67.11, +-79.33, +-134.23, +-146.44 degree turns}; a token is legal when the engine lists a stop at that signed angle (state.stops) and the disc is not blocked (canTurn)',
    'stop angles are the ones seen in long random walks from solved; the stop list is state dependent, any other angle that might exist is not a token',
    'sticker centre = the reference point of the piece shape (rigid with the piece), normal = flat tetrahedron face normal; the dome is not modelled',
    'the frame (centre and four corners, 12 stickers) never moves and is not exported',
  ],
};
