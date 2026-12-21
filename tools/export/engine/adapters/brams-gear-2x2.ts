/**
 * Bram & Oskar Gear 2x2 (Original 20:7) and Gear 2x2 Plus (20:6 + exposed sliders), src/bram-gear2.
 *
 * Tokens: U D with a quarter turn each way (U U' D D'), and the half turns R2 L2 F2 B2 (the side faces only turn
 * 180 degrees, so each is its own inverse). Larger U/D amounts are repeats. Turns are never blocked, so every
 * state is legal everywhere; the shapes of the export differ only in which gear spin positions are occupied.
 *
 * Frames (the same poses the app's animator gives its groups, see render/animator.ts):
 *   - corner c: its 3 stickers (U/D, F/B, R/L, solved frame of the prototype UFR corner) turned by the corner's exact
 *     orientation matrix `ori`. A corner never twists (the gear rack must face y = 0), so ori is fixed by the slot.
 *   - gear g: one cog sticker, whose solved frame is the FL prototype (normal on the F face, centre on the axle).
 *     World pose = Ry(phi) Rz(spin angle) Ry(-phiFL), phi = gearSlotAzimuth(variant, slot, beltPhase) and spin angle
 *     = spin * 2 pi / spinMod about the gear's own outward axle. The spin tilts the cog's normal on a cone about the
 *     axle, so every one of the 14 (Original) / 12 (Plus) spin steps is a different frame without a tangent. The
 *     180 degree carrier flip is already inside `spin` (the app subtracts it from the wheel and adds it to the
 *     carrier, the product is the same).
 *   - slider (Plus only): one curved strip sticker per gear, on the carrier, so it follows the slot and the
 *     `flipped` carrier turn but NOT the wheel spin: Ry(phi) Rz(flipped ? 180 : 0) Ry(-phiFL). Its centre is the
 *     middle of the FL slider region on the F face; flipped moves it to the other side of its gear.
 *
 * Hidden state: none is left out. beltPhase is visible on Plus (the gears sit at +-27 or +-18 degrees) and on the
 * Original it is the parity of the gear permutation (only U/D quarter turns move the belt, an 8-cycle; R2 etc. are
 * even), so the sticker frames already determine it. The Original's `flipped` flag has no effect on any frame, move
 * or the solved test (isSolved ignores it without sliders), so it is not exposed there.
 * Whole-cube rotations (U D', R2 L2, F2 B2) are not moves: the states are reported as the app stores them.
 */
import { BRAM_SPECS, COLORS, type BramVariant } from '../../../../src/bram-gear2/config';
import { CORNER_SLOTS, FACES, GEAR_SLOTS, gearSlotAzimuth } from '../../../../src/bram-gear2/geometry';
import { type Move, formatMove, invertMove } from '../../../../src/bram-gear2/notation';
import { BramGear2State } from '../../../../src/bram-gear2/state';
import { type Mat3, type Vec3, mat3Mul, mat3Vec } from '../../../../src/puzzle/vec';
import type { EngineAdapter, StickerFrame } from '../adapter';

const MOVES: Move[] = [
  { face: 'U', amount: 1 }, { face: 'U', amount: -1 },
  { face: 'D', amount: 1 }, { face: 'D', amount: -1 },
  { face: 'R', amount: 2 }, { face: 'L', amount: 2 }, { face: 'F', amount: 2 }, { face: 'B', amount: 2 },
];
const BY_TOKEN = new Map(MOVES.map((m) => [formatMove(m), m]));
const TOKENS = [...BY_TOKEN.keys()];
const INVERSE = Object.fromEntries(MOVES.map((m) => [formatMove(m), formatMove(invertMove(m))]));

const ry = (a: number): Mat3 => [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)];
const rz = (a: number): Mat3 => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1];

/** Solved frames of the prototype UFR corner, ordered [U (+Y), F (+Z), R (+X)] like the engine's corner faces. */
const CORNER_PROTO: ReadonlyArray<{ centre: Vec3; normal: Vec3 }> = [
  { centre: [0.5, 1, 0.5], normal: [0, 1, 0] },
  { centre: [0.5, 0.5, 1], normal: [0, 0, 1] },
  { centre: [1, 0.5, 0.5], normal: [1, 0, 0] },
];

function variantAdapter(variant: BramVariant): EngineAdapter<BramGear2State> {
  const spec = BRAM_SPECS[variant];
  const phiFl = -Math.PI / 8 + spec.evenAzimuthShift; // home azimuth of the FL gear, the prototype
  const sl = spec.sliderProfile;
  // FL cog sticker: centre where the axle meets the F face plane, normal on the F face.
  const gearCentre: Vec3 = [Math.tan(phiFl), 0, 1];
  const gearNormal: Vec3 = [0, 0, 1];
  // FL slider sticker: middle of its region on the F face, left of the face-centre seam.
  const sliderCentre: Vec3 | null = sl ? [-(Math.tan(sl.phiOut) + Math.tan(sl.phiIn)) / 2, 0, 1] : null;
  const sliderNormal: Vec3 = [0, 0, 1];
  const toFlLocal = ry(-phiFl);
  const R180z = rz(Math.PI);

  return {
    id: spec.id,
    title: `${spec.title} (Calvin's Puzzle)`,
    app: 'bram-gear2',
    colours: FACES.map((f) => COLORS[f]),
    tokens: TOKENS,
    inverse: INVERSE,
    solved: () => BramGear2State.solved(variant),
    apply: (state, token) => state.apply(BY_TOKEN.get(token)!),
    stickers(state): StickerFrame[] {
      const out: StickerFrame[] = [];
      for (const c of state.corners) {
        const slot = CORNER_SLOTS[c.pieceId]!;
        CORNER_PROTO.forEach((p, k) => {
          out.push({
            key: `c${c.pieceId}:${k}`,
            colour: FACES.indexOf(slot.faces[k]!),
            centre: mat3Vec(c.ori, p.centre),
            normal: mat3Vec(c.ori, p.normal),
          });
        });
      }
      for (const g of state.gears) {
        const colour = FACES.indexOf(GEAR_SLOTS[g.pieceId]!.face);
        const phi = gearSlotAzimuth(variant, g.slot, state.beltPhase);
        const wheel = mat3Mul(ry(phi), mat3Mul(rz((g.spin * 2 * Math.PI) / spec.spinMod), toFlLocal));
        out.push({ key: `g${g.pieceId}`, colour, centre: mat3Vec(wheel, gearCentre), normal: mat3Vec(wheel, gearNormal) });
        if (sliderCentre) {
          const carrier = mat3Mul(ry(phi), mat3Mul(g.flipped ? R180z : rz(0), toFlLocal));
          out.push({ key: `s${g.pieceId}`, colour, centre: mat3Vec(carrier, sliderCentre), normal: mat3Vec(carrier, sliderNormal) });
        }
      }
      return out;
    },
    notes: [
      'tokens: U U\' D D\' (quarter turns), R2 L2 F2 B2 (half turns, own inverse); never blocked',
      'corner stickers: 3 per corner at the quadrant centres of the solved corner, turned by the engine ori matrix',
      'gear cog sticker: normal tilts on a cone about the gear axle as the wheel spins, so each spin step is a distinct frame (no tangent)',
      sl ? 'Plus: one slider sticker per gear on the carrier (follows slot and the 180 degree carrier flip, not the wheel spin)' : 'Original: no sliders; the carrier flip flag has no effect and is not exposed',
      'beltPhase is not a pseudo-sticker: visible through the gear azimuths on Plus, and the parity of the gear permutation on Original',
      'sticker centres are rigid representative points of each region, not exact centroids (outlines are CSG, not modelled)',
    ],
  };
}

export const adapters: EngineAdapter<BramGear2State>[] = [variantAdapter('original'), variantAdapter('plus')];
