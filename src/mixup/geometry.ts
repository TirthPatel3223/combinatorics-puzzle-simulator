import { type Plane } from '../puzzle/planes';
import { type Mat3, type Vec3 } from '../puzzle/vec';
import { type MixupSpec } from './catalog';
import { type FaceId } from './config';
import { axisTurnAngleMat3, axisTurnMat3 } from './orient';

export interface FaceBasis {
  readonly id: FaceId;
  readonly normal: Vec3;
  readonly u: Vec3;
  readonly v: Vec3;
  readonly axis: 0 | 1 | 2;
  readonly sign: 1 | -1;
}

export const FACES: Record<FaceId, FaceBasis> = {
  U: { id: 'U', normal: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1], axis: 1, sign: 1 },
  D: { id: 'D', normal: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], axis: 1, sign: -1 },
  F: { id: 'F', normal: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], axis: 2, sign: 1 },
  B: { id: 'B', normal: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], axis: 2, sign: -1 },
  R: { id: 'R', normal: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], axis: 0, sign: 1 },
  L: { id: 'L', normal: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], axis: 0, sign: -1 },
};

export function oppositeFace(f: FaceId): FaceId {
  switch (f) {
    case 'U':
      return 'D';
    case 'D':
      return 'U';
    case 'F':
      return 'B';
    case 'B':
      return 'F';
    case 'R':
      return 'L';
    case 'L':
      return 'R';
  }
}

export type SliceId =
  | FaceId
  | 'M'
  | 'E'
  | 'S'
  | 'Mr'
  | 'Ml'
  | 'Eu'
  | 'Ed'
  | 'Sf'
  | 'Sb'
  | 'Uw'
  | 'Dw'
  | 'Rw'
  | 'Lw'
  | 'Fw'
  | 'Bw';

export interface SliceSpec {
  readonly id: SliceId;
  readonly axis: 0 | 1 | 2;
  /** Sign of clockwise step when viewed from axis `+1` (+1 = CCW around +axis for D/L/B/M/E, -1 = CW around +axis for U/R/F/S). */
  readonly cwSign: 1 | -1;
  /** Coordinate slab [lo, hi] along `axis` in [-1, 1] unit coordinates. */
  readonly lo: number;
  readonly hi: number;
  /** Interior boundary planes along `axis` separating rotated pieces from stationary pieces. */
  readonly cutCoords: readonly number[];
  /** Number of 15° ticks per 1 positive step (6 = 90°, 3 = 45°, 2 = 30°). */
  readonly stepTicks15: 6 | 3 | 2;
  /** Period in single steps (4 for 90°, 8 for 45°, 12 for 30°). */
  readonly stepOrder: 4 | 8 | 12;
  /** Physical outward vector used for UI/drag intuition. */
  readonly viewNormal: Vec3;
  readonly label: string;
}

const OUTER_POSITIVE_NORMALS: readonly Vec3[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

const OUTER_NEGATIVE_NORMALS: readonly Vec3[] = [
  [-1, 0, 0],
  [0, -1, 0],
  [0, 0, -1],
];

/**
 * Son-Mum (Shallow Mixup): the only planes no piece straddles in the solved state are x = ±D, so the puzzle turns as a
 * 3-layer Mixup with thin outer layers (slab beyond ±D, 90 deg) and a thick middle slice (|x| <= D, 45 deg).
 * The cuts at ±d are the boundaries of the son and wing pieces; the four bars parallel to each axis straddle them,
 * so an inner layer (slab beyond ±d) never frees up and is not offered.
 */
function buildSonMumSlices(spec: MixupSpec): readonly SliceSpec[] {
  const D = spec.tOut ?? spec.tCut;
  const slices: SliceSpec[] = [];
  const outerPos: readonly FaceId[] = ['R', 'U', 'F'];
  const outerNeg: readonly FaceId[] = ['L', 'D', 'B'];
  const midIds: readonly SliceId[] = ['M', 'E', 'S'];
  const midCwSign: readonly (1 | -1)[] = [1, 1, -1];
  const midNormals: readonly Vec3[] = [
    [-1, 0, 0],
    [0, -1, 0],
    [0, 0, 1],
  ];

  for (let axis = 0 as 0 | 1 | 2; axis < 3; axis = (axis + 1) as 0 | 1 | 2) {
    slices.push({
      id: outerPos[axis], axis, cwSign: -1, lo: D, hi: 1.5, cutCoords: [D],
      stepTicks15: 6, stepOrder: 4, viewNormal: OUTER_POSITIVE_NORMALS[axis], label: outerPos[axis],
    });
    slices.push({
      id: outerNeg[axis], axis, cwSign: 1, lo: -1.5, hi: -D, cutCoords: [-D],
      stepTicks15: 6, stepOrder: 4, viewNormal: OUTER_NEGATIVE_NORMALS[axis], label: outerNeg[axis],
    });
    slices.push({
      id: midIds[axis], axis, cwSign: midCwSign[axis], lo: -D, hi: D, cutCoords: [-D, D],
      stepTicks15: 3, stepOrder: 8, viewNormal: midNormals[axis], label: midIds[axis],
    });
  }
  return slices;
}

/** Build all legal slice definitions for a MixupSpec. */
export function buildSlicesForSpec(spec: MixupSpec): readonly SliceSpec[] {
  if (spec.family === 'sonmum') return buildSonMumSlices(spec);
  const { layers, tCut, middleStepDeg } = spec;
  const midTicks: 3 | 2 = middleStepDeg === 45 ? 3 : 2;
  const midOrder: 8 | 12 = middleStepDeg === 45 ? 8 : 12;
  const slices: SliceSpec[] = [];

  // Positive and negative outer face turns (U, D, R, L, F, B): 90° steps
  const outerPos: readonly FaceId[] = ['R', 'U', 'F'];
  const outerNeg: readonly FaceId[] = ['L', 'D', 'B'];
  const midIds: readonly SliceId[] = ['M', 'E', 'S'];
  const midCwSign: readonly (1 | -1)[] = [1, 1, -1]; // M follows L(+1 around +X), E follows D(+1 around +Y), S follows F(-1 around +Z)
  const midNormals: readonly Vec3[] = [
    [-1, 0, 0],
    [0, -1, 0],
    [0, 0, 1],
  ];
  const innerPosIds: readonly SliceId[] = ['Mr', 'Eu', 'Sf'];
  const innerNegIds: readonly SliceId[] = ['Ml', 'Ed', 'Sb'];
  const widePosIds: readonly SliceId[] = ['Rw', 'Uw', 'Fw'];
  const wideNegIds: readonly SliceId[] = ['Lw', 'Dw', 'Bw'];

  for (let axis = 0 as 0 | 1 | 2; axis < 3; axis = (axis + 1) as 0 | 1 | 2) {
    // +outer (R, U, F): clockwise looking from +axis is -angle around +axis
    slices.push({
      id: outerPos[axis],
      axis,
      cwSign: -1,
      lo: tCut,
      hi: 1.5,
      cutCoords: [tCut],
      stepTicks15: 6,
      stepOrder: 4,
      viewNormal: OUTER_POSITIVE_NORMALS[axis],
      label: outerPos[axis],
    });
    // -outer (L, D, B): clockwise looking from -axis is +angle around +axis
    slices.push({
      id: outerNeg[axis],
      axis,
      cwSign: 1,
      lo: -1.5,
      hi: -tCut,
      cutCoords: [-tCut],
      stepTicks15: 6,
      stepOrder: 4,
      viewNormal: OUTER_NEGATIVE_NORMALS[axis],
      label: outerNeg[axis],
    });

    // Full middle slice (M, E, S)
    slices.push({
      id: midIds[axis],
      axis,
      cwSign: midCwSign[axis],
      lo: -tCut,
      hi: tCut,
      cutCoords: [-tCut, tCut],
      stepTicks15: midTicks,
      stepOrder: midOrder,
      viewNormal: midNormals[axis],
      label: midIds[axis],
    });

    if (layers[axis] === 4) {
      // Independent 45° thin inner slices [0, tCut] and [-tCut, 0]
      slices.push({
        id: innerPosIds[axis],
        axis,
        cwSign: -1,
        lo: 0,
        hi: tCut,
        cutCoords: [0, tCut],
        stepTicks15: midTicks,
        stepOrder: midOrder,
        viewNormal: OUTER_POSITIVE_NORMALS[axis],
        label: innerPosIds[axis],
      });
      slices.push({
        id: innerNegIds[axis],
        axis,
        cwSign: 1,
        lo: -tCut,
        hi: 0,
        cutCoords: [-tCut, 0],
        stepTicks15: midTicks,
        stepOrder: midOrder,
        viewNormal: OUTER_NEGATIVE_NORMALS[axis],
        label: innerNegIds[axis],
      });
      // Half-cube wide turns (Uw, Dw, Rw, Lw, Fw, Bw): 90° around 0-plane
      slices.push({
        id: widePosIds[axis],
        axis,
        cwSign: -1,
        lo: 0,
        hi: 1.5,
        cutCoords: [0],
        stepTicks15: 6,
        stepOrder: 4,
        viewNormal: OUTER_POSITIVE_NORMALS[axis],
        label: widePosIds[axis],
      });
      slices.push({
        id: wideNegIds[axis],
        axis,
        cwSign: 1,
        lo: -1.5,
        hi: 0,
        cutCoords: [0],
        stepTicks15: 6,
        stepOrder: 4,
        viewNormal: OUTER_NEGATIVE_NORMALS[axis],
        label: wideNegIds[axis],
      });
    }
  }
  return slices;
}

/** Exact rotation matrix for rotating `slice` by `steps` units of its step angle. */
export function sliceTurnMat3(slice: SliceSpec, steps: number): Mat3 {
  return axisTurnMat3(slice.axis, slice.cwSign * steps * slice.stepTicks15);
}

/** Smooth animation rotation matrix for `angleRad` along `slice`'s positive step direction. */
export function sliceTurnAngleMat3(slice: SliceSpec, angleRad: number): Mat3 {
  return axisTurnAngleMat3(slice.axis, slice.cwSign * angleRad);
}

/** Unit-normal plane `{ n, d }` perpendicular to `axis` at coordinate `coord`. */
export function axisPlane(axis: 0 | 1 | 2, coord: number): Plane {
  const n: Vec3 = axis === 0 ? [1, 0, 0] : axis === 1 ? [0, 1, 0] : [0, 0, 1];
  return { n, d: coord };
}
