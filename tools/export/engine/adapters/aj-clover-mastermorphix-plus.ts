/**
 * AJ Clover Mastermorphix Plus (src/ajmorphix): a face-turning triakis tetrahedron with 12 edge axes and two cut
 * spheres per axis (shallow and deep), 240 pieces (144 stickers), jumbling and shape-shifting.
 *
 * A turn of cut k carries every piece inside sphere k about the edge axis; it is possible only if no piece straddles
 * the sphere (AjMorphixState.canTurn), and only at an angle the engine lists as a stop (AjMorphixState.stops): the
 * 180 degree half turn or a jumble stop where the turned cuts line up with a neighbouring axis.
 *
 * Tokens: fixed signed angles, not "the next stop": the stop list depends on the state, so next-stop-clockwise and
 * next-stop-anticlockwise are not inverses of each other. The angle set is {180, +-70.53, +-109.47, +-38.94,
 * +-141.06} degrees (the stop angles the engine produced in long random walks from solved), on each of the 24 cuts.
 * A token is legal in a state exactly when the engine lists a stop of that cut at that signed angle.
 */

import { cutName } from '../../../../src/ajmorphix/notation';
import { FACE_NORMAL, CUT_COUNT } from '../../../../src/ajmorphix/geometry';
import { PIECES, SEED_POINTS, SHAPES } from '../../../../src/ajmorphix/pieces';
import { AjMorphixModel, AjMorphixState } from '../../../../src/ajmorphix/state';
import type { EngineAdapter, StickerFrame } from '../adapter';
import { move, turn as rotate } from '../helpers';

const MODEL = new AjMorphixModel();
const DEG = Math.PI / 180;

/** Jumble angles (degrees, positive), measured from the engine's own alignments. */
const JUMBLE_DEGREES = [38.9424, 70.5288, 109.4712, 141.0576];
const fmt = (d: number): string => (Math.round(d * 100) / 100).toString();

interface Tok { readonly cut: number; readonly angle: number /* signed, radians, in (-pi, pi] */ }
const TOKS = new Map<string, Tok>();
const inverse: Record<string, string> = {};
for (let cut = 0; cut < CUT_COUNT; cut++) {
  const base = cutName(cut);
  TOKS.set(base, { cut, angle: Math.PI });
  inverse[base] = base;
  for (const d of JUMBLE_DEGREES) {
    const plus = `${base}[${fmt(d)}]`;
    const minus = `${base}[-${fmt(d)}]`;
    TOKS.set(plus, { cut, angle: d * DEG });
    TOKS.set(minus, { cut, angle: -d * DEG });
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

// stops(cut, 1) per state and cut, computed once however many tokens ask
const STOPS = new WeakMap<AjMorphixState, Map<number, ReturnType<AjMorphixState['stops']>>>();
function stopsOf(state: AjMorphixState, cut: number) {
  let per = STOPS.get(state);
  if (!per) STOPS.set(state, (per = new Map()));
  let s = per.get(cut);
  if (!s) per.set(cut, (s = state.stops(cut, 1)));
  return s;
}

// Stickers: a piece's stickered faces carry the piece's colour; the sticker centre is the piece's seed point (inside
// its cell, rigid with the piece), the normal the flat face normal of the tetrahedron, both carried by the piece's
// world orientation matrix. Pieces without stickers still decide which cuts are blocked, so each gets one hidden
// pseudo-sticker (rule 4) carrying its whole orientation: centre = seed, normal and tangent two fixed directions.
const FACE_COLOURS = ['green', 'blue', 'orange', 'yellow'];
const INNER_BASE = FACE_COLOURS.length;
const innerShapes = SHAPES.map((s, i) => (s.faces.length === 0 ? i : -1)).filter((i) => i >= 0);
const COLOURS = [...FACE_COLOURS, ...innerShapes.map((i) => `hidden-${SHAPES[i].name}`)];

const STICKERS = PIECES.flatMap((p, piece) => {
  const shape = SHAPES[p.shape];
  const seed = SEED_POINTS[p.shape];
  if (shape.faces.length === 0) {
    return [{ piece, key: `${piece}:hidden`, colour: INNER_BASE + innerShapes.indexOf(p.shape), centre: seed, normal: [0, 0, 1] as const, tangent: [1, 0, 0] as const }];
  }
  return shape.faces.map((f, k) => ({ piece, key: `${piece}:${k}`, colour: p.colors[k], centre: seed, normal: FACE_NORMAL[f], tangent: undefined }));
});

export const adapter: EngineAdapter<AjMorphixState> = {
  id: 'aj-clover-mastermorphix-plus',
  title: 'AJ Clover Mastermorphix Plus',
  app: 'ajmorphix',
  colours: COLOURS,
  tokens: [...TOKS.keys()],
  inverse,
  solved: () => AjMorphixState.solved(MODEL),
  apply(state, token) {
    const tok = TOKS.get(token)!;
    if (!state.canTurn(tok.cut)) return null;
    const stop = stopsOf(state, tok.cut).find((s) => Math.abs(signed(s.turn.angle) - tok.angle) < 1e-3);
    if (!stop) return null;
    const next = state.clone();
    next.apply(stop.turn);
    return next;
  },
  stickers(state): StickerFrame[] {
    return STICKERS.map((s) => {
      const m = state.matrix(s.piece);
      const f: StickerFrame = { key: s.key, colour: s.colour, centre: move(m, s.centre as never), normal: rotate(m, s.normal as never) };
      return s.tangent ? { ...f, tangent: rotate(m, s.tangent as never) } : f;
    });
  },
  notes: [
    'tokens: 24 cuts (12 edge axes x shallow/deep) x {180 half turn, +-38.94, +-70.53, +-109.47, +-141.06 degree jumble turns}; a token is legal when the engine lists a stop at that signed angle (state.stops) and the cut is not blocked (canTurn)',
    'jumble stop angles are the ones seen in long random walks from solved; the stop list is state dependent, any other angle that might exist is not a token',
    'sticker centre = the seed point of the piece shape (rigid with the piece), normal = flat tetrahedron face normal; the dome is not modelled',
    'hidden state: pieces without stickers decide which cuts are blocked, so each has a hidden pseudo-sticker (own colour per shape) with centre, normal and tangent carrying its full orientation',
    'the fixed core (the cell outside every sphere) never moves and is not exported',
  ],
};
