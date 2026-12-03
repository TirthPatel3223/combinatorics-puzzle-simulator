import { AXIS_INDEX, type AxisId, FACE_AXIS, type FaceId, type GridPos } from './geometry';

/**
 * Complete move set of the CrazyBad 4×4×5 Cuboid (Center-Shifted).
 *
 * Cut planes in doubled-cubie integer coordinates:
 *   Core cuts (ALWAYS open, never bandaged):
 *     x ∈ {-2, 0, +2},  y ∈ {-2, 0, +2},  z ∈ {-2, 0, +2}
 *   Cap cuts (DYNAMICALLY BANDAGED — open if and only if all 16 cap pieces occupy that face's
 *   outer cap layer ±5, forming a complete 4×4 circular cap track):
 *     y = +4 (top cap cut: governs `U` and `2U`),
 *     y = -4 (`Dc`), x = +4 (`Rc`), x = -4 (`Lc`), z = +4 (`Fc`), z = -4 (`Bc`).
 *
 * Turning any contiguous slab along an axis requires every interior cut plane bounding that slab
 * to be open. Therefore:
 *   - Every 4×4×4 core slice (`Uw`, `3U`, `3Uw`, `2D`, `Dw`, `D`, `R`, `2R`, `Rw`, `2L`, `Lw`, `L`,
 *     `F`, `2F`, `Fw`, `2B`, `Bw`, `B`) is ALWAYS legal and turns freely by 90°, 180°, or 270°,
 *     carrying along any cap pieces attached to that slice.
 *   - `U` (top cap layer, `iy === +5`) and `2U` (top core layer alone, `iy === +3`) shear across
 *     the `y = +4` cap cut and are BANDAGED whenever fewer than 16 cap pieces sit on `+Y`.
 *   - If all 16 cap pieces are gathered onto any other face (`D`, `R`, `L`, `F`, `B`), that face's
 *     cap cut (`Dc`, `Rc`, `Lc`, `Fc`, `Bc`) unlocks automatically!
 */

export type PrimaryMoveToken =
  // Y axis (5 layers when solved: top cap U, 2nd layer 2U, top 2 Uw, mid-top 3U, mid-bot 2D, bottom D)
  | 'U'
  | '2U'
  | 'Uw'
  | '3U'
  | '2D'
  | 'D'
  // X axis (4 layers: L, 2L, 2R, R)
  | 'L'
  | '2L'
  | '2R'
  | 'R'
  // Z axis (4 layers: F, 2F, 2B, B)
  | 'F'
  | '2F'
  | '2B'
  | 'B';

export type WideMoveToken = '3Uw' | 'Dw' | 'Rw' | 'Lw' | 'Fw' | 'Bw';

/** Dynamic cap-layer moves for the five non-U faces (unlocked whenever all 16 caps gather on that face). */
export type AltCapMoveToken = 'Dc' | 'Rc' | 'Lc' | 'Fc' | 'Bc';

export type MoveToken = PrimaryMoveToken | WideMoveToken | AltCapMoveToken;

export interface MoveSpec {
  readonly token: MoveToken;
  /** Direction of a positive (+1) turn: 90° clockwise as seen from outside `face`. */
  readonly face: FaceId;
  readonly axis: AxisId;
  /**
   * Inclusive range [minCoord, maxCoord] along `axis` in doubled-cubie integer coordinates
   * ({-5, -3, -1, +1, +3, +5}) of pieces moved by this turn.
   */
  readonly minCoord: number;
  readonly maxCoord: number;
  /**
   * If non-null, this move shears across the outer cap cut on `requiresCompleteCapOn`
   * and is legal ONLY when all 16 cap pieces sit on that face.
   */
  readonly requiresCompleteCapOn: FaceId | null;
  /** Short human description for tooltips. */
  readonly label: string;
}

export const MOVE_SPECS: Readonly<Record<MoveToken, MoveSpec>> = {
  // ---------------- Y axis ----------------
  U: {
    token: 'U',
    face: 'U',
    axis: 'y',
    minCoord: 5,
    maxCoord: 5,
    requiresCompleteCapOn: 'U',
    label: 'top cap layer (5th layer)',
  },
  '2U': {
    token: '2U',
    face: 'U',
    axis: 'y',
    minCoord: 3,
    maxCoord: 3,
    requiresCompleteCapOn: 'U',
    label: '2nd layer from top (under cap)',
  },
  Uw: {
    token: 'Uw',
    face: 'U',
    axis: 'y',
    minCoord: 3,
    maxCoord: 5,
    requiresCompleteCapOn: null,
    label: 'top 2 layers (top core + caps)',
  },
  '3U': {
    token: '3U',
    face: 'U',
    axis: 'y',
    minCoord: 1,
    maxCoord: 1,
    requiresCompleteCapOn: null,
    label: 'upper-middle layer',
  },
  '3Uw': {
    token: '3Uw',
    face: 'U',
    axis: 'y',
    minCoord: 1,
    maxCoord: 5,
    requiresCompleteCapOn: null,
    label: 'top 3 layers (upper half)',
  },
  '2D': {
    token: '2D',
    face: 'D',
    axis: 'y',
    minCoord: -1,
    maxCoord: -1,
    requiresCompleteCapOn: null,
    label: 'lower-middle layer',
  },
  Dw: {
    token: 'Dw',
    face: 'D',
    axis: 'y',
    minCoord: -5,
    maxCoord: -1,
    requiresCompleteCapOn: null,
    label: 'bottom 2 layers (lower half)',
  },
  D: {
    token: 'D',
    face: 'D',
    axis: 'y',
    minCoord: -5,
    maxCoord: -3,
    requiresCompleteCapOn: null,
    label: 'bottom layer',
  },
  Dc: {
    token: 'Dc',
    face: 'D',
    axis: 'y',
    minCoord: -5,
    maxCoord: -5,
    requiresCompleteCapOn: 'D',
    label: 'bottom cap layer',
  },

  // ---------------- X axis ----------------
  R: {
    token: 'R',
    face: 'R',
    axis: 'x',
    minCoord: 3,
    maxCoord: 5,
    requiresCompleteCapOn: null,
    label: 'right 4×5 face',
  },
  '2R': {
    token: '2R',
    face: 'R',
    axis: 'x',
    minCoord: 1,
    maxCoord: 1,
    requiresCompleteCapOn: null,
    label: 'inner right slice',
  },
  Rw: {
    token: 'Rw',
    face: 'R',
    axis: 'x',
    minCoord: 1,
    maxCoord: 5,
    requiresCompleteCapOn: null,
    label: 'right 2 layers',
  },
  Rc: {
    token: 'Rc',
    face: 'R',
    axis: 'x',
    minCoord: 5,
    maxCoord: 5,
    requiresCompleteCapOn: 'R',
    label: 'right cap layer',
  },
  '2L': {
    token: '2L',
    face: 'L',
    axis: 'x',
    minCoord: -1,
    maxCoord: -1,
    requiresCompleteCapOn: null,
    label: 'inner left slice',
  },
  Lw: {
    token: 'Lw',
    face: 'L',
    axis: 'x',
    minCoord: -5,
    maxCoord: -1,
    requiresCompleteCapOn: null,
    label: 'left 2 layers',
  },
  L: {
    token: 'L',
    face: 'L',
    axis: 'x',
    minCoord: -5,
    maxCoord: -3,
    requiresCompleteCapOn: null,
    label: 'left 4×5 face',
  },
  Lc: {
    token: 'Lc',
    face: 'L',
    axis: 'x',
    minCoord: -5,
    maxCoord: -5,
    requiresCompleteCapOn: 'L',
    label: 'left cap layer',
  },

  // ---------------- Z axis ----------------
  F: {
    token: 'F',
    face: 'F',
    axis: 'z',
    minCoord: 3,
    maxCoord: 5,
    requiresCompleteCapOn: null,
    label: 'front 4×5 face',
  },
  '2F': {
    token: '2F',
    face: 'F',
    axis: 'z',
    minCoord: 1,
    maxCoord: 1,
    requiresCompleteCapOn: null,
    label: 'inner front slice',
  },
  Fw: {
    token: 'Fw',
    face: 'F',
    axis: 'z',
    minCoord: 1,
    maxCoord: 5,
    requiresCompleteCapOn: null,
    label: 'front 2 layers',
  },
  Fc: {
    token: 'Fc',
    face: 'F',
    axis: 'z',
    minCoord: 5,
    maxCoord: 5,
    requiresCompleteCapOn: 'F',
    label: 'front cap layer',
  },
  '2B': {
    token: '2B',
    face: 'B',
    axis: 'z',
    minCoord: -1,
    maxCoord: -1,
    requiresCompleteCapOn: null,
    label: 'inner back slice',
  },
  Bw: {
    token: 'Bw',
    face: 'B',
    axis: 'z',
    minCoord: -5,
    maxCoord: -1,
    requiresCompleteCapOn: null,
    label: 'back 2 layers',
  },
  B: {
    token: 'B',
    face: 'B',
    axis: 'z',
    minCoord: -5,
    maxCoord: -3,
    requiresCompleteCapOn: null,
    label: 'back 4×5 face',
  },
  Bc: {
    token: 'Bc',
    face: 'B',
    axis: 'z',
    minCoord: -5,
    maxCoord: -5,
    requiresCompleteCapOn: 'B',
    label: 'back cap layer',
  },
};

export const ALL_MOVE_TOKENS = Object.keys(MOVE_SPECS) as MoveToken[];

export const CAP_TOKEN_FOR_FACE: Readonly<Record<FaceId, MoveToken>> = {
  U: 'U',
  D: 'Dc',
  R: 'Rc',
  L: 'Lc',
  F: 'Fc',
  B: 'Bc',
};

export const CORE_OUTER_TOKEN_FOR_FACE: Readonly<Record<FaceId, MoveToken>> = {
  U: 'Uw',
  D: 'D',
  R: 'R',
  L: 'L',
  F: 'F',
  B: 'B',
};

/** Right-handed rotation angle in radians for a +1 (90° CW seen from outside) turn. */
export const QUARTER_RAD = -Math.PI / 2;

/** True when a piece at grid position `pos` lies in the slab moved by `token`. */
export function inMoveSlab(token: MoveToken, pos: GridPos): boolean {
  const spec = MOVE_SPECS[token];
  const c = pos[AXIS_INDEX[spec.axis]];
  return c >= spec.minCoord && c <= spec.maxCoord;
}

/** True when a cap piece at `pos` sits on the outer cap layer (±5) of `face`. */
export function isCapOnFace(pos: GridPos, face: FaceId): boolean {
  const { axis, sign } = FACE_AXIS[face];
  return pos[AXIS_INDEX[axis]] === 5 * sign;
}
