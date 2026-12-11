/**
 * Constants of MF8 Grilles 2 (Grilles Cube II, also sold as "Window Grilles II"). Change them here only.
 * docs/mf8-grilles-2.md says how each number was measured.
 *
 * Model units: the cube is [-1, 1]^3, so one unit is half an edge.
 */

export const PUZZLE_INFO = {
  name: 'MF8 Grilles II',
  sizeMm: '66 × 66 × 66',
} as const;

export const EDGE_MM = 66;
export const MM = 2 / EDGE_MM;
/** Model units to scene units (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

/**
 * Face slabs: each face layer is the part of the cube beyond ±FACE_PLANE. Fitted to the product photos
 * (tools/grilles2/gapfit.py: 0.5015 with the design below, 0.4995 with everything free).
 */
export const FACE_PLANE = 0.5;

/**
 * Both corner cut spheres of a corner share one centre, on its body diagonal just outside the cube:
 * SPHERE_CENTRE × the vertex. Fitted: 1.107 to 1.124.
 */
export const SPHERE_CENTRE = 1.12;

/**
 * The circles the two spheres leave on a face. The photos show the shallow one passing exactly through
 * the crossing of the two slab lines (a, a), and the deep one through the middle of a slab line (0, a).
 */
export const TIP_CIRCLE = (SPHERE_CENTRE - FACE_PLANE) * Math.SQRT2;
export const DEEP_CIRCLE = Math.hypot(SPHERE_CENTRE, SPHERE_CENTRE - FACE_PLANE);

/**
 * Sphere radii. The centre sits SPHERE_CENTRE - 1 behind each face. The deep sphere stops well short of
 * the opposite face slab (SPHERE_CENTRE + FACE_PLANE away), so every face turn carries whole cells.
 */
export const TIP_RADIUS = Math.hypot(TIP_CIRCLE, SPHERE_CENTRE - 1);
export const DEEP_RADIUS = Math.hypot(DEEP_CIRCLE, SPHERE_CENTRE - 1);

export type FaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export const FACE_IDS: readonly FaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'];

/**
 * Sticker colours: white–yellow, blue–green, red–orange opposite. Held as in the shop photos, with the
 * white logo face in front, blue on top and red on the right.
 */
export const FACE_COLORS: Readonly<Record<FaceId, string>> = {
  U: '#1478d4',
  D: '#12a552',
  F: '#f4f4f1',
  B: '#ffd21f',
  R: '#e0282e',
  L: '#ff7a14',
};

const GAP_MM = 0.3;
const BOX_ROUND_MM = 0.9;
const EDGE_ROUND_MM = 0.35;
/** Black plastic left around every sticker, from where the flat of the piece's face ends. */
const STICKER_MARGIN_MM = 0.6;
/**
 * The outer rim is wider than the black line along a cut: the photos show about 2.3 mm from a cube edge
 * to a sticker, and 1.3 mm from a cut to a sticker.
 */
const STICKER_RIM_MM = 1.5;

export const LOOK = {
  plasticColor: '#131315',
  coreColor: '#0b0b0d',
  /** Space between neighbouring pieces (and the radial clearance of a turning part). */
  gapMm: GAP_MM,
  /** Rounding of the cube's own edges. */
  boxRoundMm: BOX_ROUND_MM,
  /** Rounding where a cut meets a face. */
  edgeRoundMm: EDGE_ROUND_MM,
  /** Rounding between two cuts. */
  cutRoundMm: 0.3,
  stickerMarginMm: STICKER_MARGIN_MM,
  /** The same margin measured from a cut surface and from a sharp cube edge. */
  stickerCutMarginMm: GAP_MM / 2 + EDGE_ROUND_MM + STICKER_MARGIN_MM,
  stickerEdgeMarginMm: BOX_ROUND_MM + STICKER_RIM_MM,
  stickerCornerMm: 1.1,
  stickerLiftMm: 0.08,
  filletStepMm: 0.55,
  filletArcStepDeg: 15,
} as const;

export const TIMING = {
  turnMs: 320,
  /** How fast each turn of a scramble plays. */
  scrambleMoveMs: 95,
} as const;
