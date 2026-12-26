/**
 * Meffert's Gear Shift (src/gear-shift): 8 corner bevel gears (4 large 8-tooth, 4 small 5-tooth) turned a tooth
 * step at a time by pulling a half apart (U D F B L R) or by spinning everything meshed (G). Every turn is legal
 * from every position, so the puzzle never blocks and has one shape.
 *
 * Tokens: each face and G with one tooth step, clockwise and anticlockwise ("U" / "U'", amount +1 / -1). Larger
 * amounts (U5 ...) are repeats of these, not extra tokens. G is kept as a token even though G = U D (it is a
 * real move on the puzzle and one primitive step).
 *
 * Frames: the app's state is only the 8 gear phases (ori). The gear surface shows its teeth at fixed slots around
 * the corner's body diagonal, so each tooth is one coloured sticker: tooth j of a gear sits at slot (j + ori) mod n,
 * at angle phase + slot * 360/n about the diagonal (measured from the X-edge neighbour towards the prototype's
 * y axis, the app's own basis from prototypeBasis and the V4 diagonal of the slot), which is exactly the
 * rotation cornerAngle(corner) the app gives the gear. A tooth's colour is the face whose sector (nearest
 * face normal projected onto the plane perpendicular to the diagonal) it stands in when solved; the one small-gear
 * tooth that sits exactly on an edge (shared by two faces) is given to the first of the corner's faces. The
 * colour pattern around a gear (large 2/3/3, small 2/2/1) has no rotational symmetry, so the phase is always
 * visible. Tooth centres sit on the pitch cone of the gear (unit radius), normal = outward sphere tangent
 * perpendicular to the cone ray. Positions are the fixed tooth slots, so the set of occupied positions never
 * changes: one shape.
 *
 * Not modelled: the 24 flat face stickers' tooth outline (a flat sticker cannot show a phase; the teeth carry that
 * information, which is why the sticker count here is 52 teeth = 4*8 + 4*5, not 24 face stickers) and the
 * sliding core (carries no state).
 */
import { COLORS, LARGE_PHASE_RAD, LARGE_PITCH_ANGLE, SMALL_PHASE_RAD, SMALL_PITCH_ANGLE } from '../../../../src/gear-shift/config';
import { CORNERS, FACES, FACE_NORMAL, prototypeBasis } from '../../../../src/gear-shift/geometry';
import { type Move, formatMove, invertMove } from '../../../../src/gear-shift/notation';
import { GearShiftState } from '../../../../src/gear-shift/state';
import { type Vec3, add, dot, scale, sub } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

const TARGETS = [...FACES, 'G'] as const;
const MOVES: Move[] = TARGETS.flatMap((target) => ([1, -1] as const).map((amount) => ({ target, amount })));
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m), m]));
const TOKENS = [...BY_TOKEN.keys()];
const INVERSE = Object.fromEntries(MOVES.map((m) => [formatMove(m), formatMove(invertMove(m))]));

interface Tooth {
  readonly corner: number;
  readonly index: number;
  readonly colour: number;
  readonly teeth: number;
}

const THETA = (kind: 'large' | 'small', slot: number): number =>
  kind === 'large'
    ? LARGE_PHASE_RAD + (slot * 2 * Math.PI) / 8
    : SMALL_PHASE_RAD + (slot * 2 * Math.PI) / 5;

/** World frame (centre, normal) of the tooth slot `slot` of `corner`. */
function slotFrame(corner: number, slot: number): { centre: Vec3; normal: Vec3 } {
  const c = CORNERS[corner]!;
  const b = prototypeBasis(c.kind);
  const th = THETA(c.kind, slot);
  const d: Vec3 = add(scale(b.x, Math.cos(th)), scale(b.y, Math.sin(th)));
  const alpha = c.kind === 'large' ? LARGE_PITCH_ANGLE : SMALL_PITCH_ANGLE;
  const ray = add(scale(b.z, Math.cos(alpha)), scale(d, Math.sin(alpha)));
  const nrm = add(scale(b.z, -Math.sin(alpha)), scale(d, Math.cos(alpha)));
  const diag = (v: Vec3): Vec3 => [v[0] * c.v4Diag[0], v[1] * c.v4Diag[1], v[2] * c.v4Diag[2]];
  return { centre: diag(ray), normal: diag(nrm) };
}

/** Colour (face index) of the tooth that is in slot `slot` when solved: the face sector it stands in. */
function slotColour(corner: number, slot: number): number {
  const c = CORNERS[corner]!;
  const { normal } = slotFrame(corner, slot);
  const axis = c.axis;
  let best = -1;
  let bestDot = -Infinity;
  c.faces.forEach((face, k) => {
    const fn = FACE_NORMAL[face];
    const perp = sub(fn, scale(axis, dot(fn, axis)));
    const d = dot(normal, perp);
    if (d > bestDot + 1e-9) {
      bestDot = d;
      best = k;
    }
  });
  return FACES.indexOf(c.faces[best]!);
}

const TOOTHS: Tooth[] = CORNERS.flatMap((c) =>
  Array.from({ length: c.teeth }, (_, index) => ({
    corner: c.id,
    index,
    colour: slotColour(c.id, index),
    teeth: c.teeth,
  })),
);
const SLOT_FRAMES = CORNERS.map((c) => Array.from({ length: c.teeth }, (_, s) => slotFrame(c.id, s)));

export const adapter: EngineAdapter<GearShiftState> = {
  id: 'gear-shift',
  title: "Meffert's Gear Shift",
  app: 'gear-shift',
  colours: FACES.map((f) => COLORS[f]),
  tokens: TOKENS,
  inverse: INVERSE,
  solved: () => GearShiftState.solved(),
  apply: (state, token) => state.apply(BY_TOKEN.get(token)!),
  stickers(state): StickerFrame[] {
    return TOOTHS.map((t) => {
      const f = SLOT_FRAMES[t.corner]![(t.index + state.ori[t.corner]!) % t.teeth]!;
      return { key: `${t.corner}:${t.index}`, colour: t.colour, centre: f.centre, normal: f.normal };
    });
  },
  notes: [
    'state = 8 gear phases; each gear shows its teeth as stickers in fixed slots, tooth j in slot (j + ori) mod n',
    'tooth colour = face sector in the solved position; 52 teeth (4*8 + 4*5), not the 24 flat face stickers',
    'tokens are one tooth step (+/-1) of U D F B L R G; larger amounts are repeats',
  ],
};
