/**
 * Physical dimensions, cut spheres, sticker margins and palette of the AJ Clover Mastermorphix Plus
 * (AJ, 3D printed in SLA resin, about 60 mm across, 2024).
 *
 * A rounded tetrahedron with 12 discs, three on each face, one beside each edge: the disc axes are the
 * face normals of a triakis tetrahedron. The four numbers marked "fitted" were fitted together to two
 * shop photos and then tested on three others; see docs/aj-clover-mastermorphix-plus.md.
 */

/** Real width of the puzzle (the bounding cube [-1, 1]^3 of the tetrahedron) in millimetres. */
export const EDGE_MM = 60;
/** Millimetres to puzzle units. */
export const MM = 2 / EDGE_MM;

/**
 * An axis is (1, 1, AXIS_TILT) up to signs and order: 0 would be the cube edges, 1 the tetrahedron's
 * faces. 3 is the triakis tetrahedron, the one value where all three neighbours of an axis are equally
 * far from it, so their cuts can line up. Left free, the fit gave 3.04.
 */
export const AXIS_TILT = 3;
/** Distance of every cut sphere's centre from the puzzle centre (fitted). */
export const CENTER_DIST = 2.108;
/** Radius of every cut sphere (fitted; the Plus's extra cuts, fitted on their own, came out the same). */
export const CUT_RADIUS = 1.446;
/** How far each face's spherical dome rises above the flat tetrahedron face (fitted). */
export const BODY_BULGE = 0.463;

export const PUZZLE_INFO = {
  name: 'AJ Clover Mastermorphix Plus',
  designer: 'AJ',
  year: 2024,
  edgeMm: EDGE_MM,
  axes: 12,
} as const;

/** Sticker colours of the four faces, close to the photographed sticker set. */
export const FACE_COLORS: Readonly<Record<'G' | 'B' | 'Y' | 'R', number>> = {
  G: 0x0fc255,
  B: 0x1478d4,
  Y: 0xf2e500,
  R: 0xf02a1d,
};

/** Distance from a cut sphere within which a sample counts as on it. */
export const STRADDLE_TOL = 0.012;
/** Target spacing between a piece's surface sample points. */
export const SAMPLE_SPACING = 0.06;
/** Two stops closer than this (radians) are the same stop. */
export const ALIGN_TOL = 1e-4;
/** How far a sample may stick out of the body before the puzzle counts as out of shape. */
export const BODY_TOL = 0.02;

export const LOOK = {
  plasticColor: 0x16181c,
  gapMm: 0.3,
  /** Rounding of the cut edges. */
  bevelMm: 0.45,
  /** Rounding of the ridges between two faces. */
  outerEdgeBevelMm: 1.2,
  /** Black between a sticker and a cut, the same on every side (measured on the photos: 1.5 mm). */
  stickerCutMarginMm: 1.6,
  /** Black between a sticker and the ridge to the next face (measured: 1.9 to 2.6 mm). */
  stickerRidgeMarginMm: 1.75,
  stickerCornerMm: 0.45,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 340,
  blockMs: 420,
} as const;
