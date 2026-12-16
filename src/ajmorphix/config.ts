/**
 * Physical dimensions, cut spheres, sticker margins and palette of the AJ Clover Mastermorphix Plus
 * (AJ, 3D printed in SLA resin, about 60 mm across, 2023-24).
 *
 * It is a rounded tetrahedron with the Clover-cube mechanism: 12 edge axes (the edges of the cube
 * that has the tetrahedron's vertices at four of its corners), each with a shallow and a deep
 * spherical cut. The cut spheres are those of the LanLan Master Clover Cube; the body is the
 * tetrahedron whose four faces bulge out as spherical domes.
 */

/** Real width of the puzzle (the bounding cube [-1, 1]^3 of the tetrahedron) in millimetres. */
export const EDGE_MM = 60;
/** Millimetres to puzzle units (the bounding cube is [-1, 1]^3). */
export const MM = 2 / EDGE_MM;

/** Every cut sphere is centred on a cube-edge midpoint, at distance sqrt(2) from the centre. */
export const CENTER_DIST = Math.SQRT2;
/** Shallow (outer) layer radius. Fitted to photos, see docs/aj-clover-mastermorphix-plus.md. */
export const SMALL_RADIUS = 0.83;
/** Deep layer radius. */
export const BIG_RADIUS = 1.165;
/** Black core ball, inside the closest approach of the deep spheres (sqrt(2) - 1.165 = 0.25). */
export const CORE_RADIUS = 0.2;

/**
 * How far each face's dome rises above the flat tetrahedron face, in puzzle units. Each face is a
 * sphere through its three vertices; 0.519 would make the body a Reuleaux tetrahedron.
 */
export const BODY_BULGE = 0.455;

export const PUZZLE_INFO = {
  name: 'AJ Clover Mastermorphix Plus',
  designer: 'AJ',
  year: 2024,
  edgeMm: EDGE_MM,
  axes: 12,
  layers: 2,
} as const;

/** Sticker colours of the four faces (G, B, O, Y). */
export const FACE_COLORS: Readonly<Record<'G' | 'B' | 'O' | 'Y', number>> = {
  G: 0x009e47,
  B: 0x0046ad,
  O: 0xff5800,
  Y: 0xe8e600,
};

/** Distance from a cut sphere within which a sample counts as on it. */
export const STRADDLE_TOL = 0.012;
/** Target spacing between a piece's surface sample points. */
export const SAMPLE_SPACING = 0.075;
/** Two stops closer than this (radians) are the same stop. */
export const ALIGN_TOL = 1e-4;
/** How far a sample may stick out of the body before the puzzle counts as out of shape. */
export const BODY_TOL = 0.02;

export const LOOK = {
  plasticColor: 0x16181c,
  gapMm: 0.3,
  /** Rounding of the cut edges. */
  bevelMm: 0.35,
  /** Rounding of the outer body edges. */
  outerEdgeBevelMm: 0.8,
  /** Inset of every sticker from its piece's flat top, the same on all sides. */
  stickerInsetMm: 0.75,
  stickerCornerMm: 0.6,
  stickerLiftMm: 0.06,
} as const;

export const TIMING = {
  turnMs: 340,
  blockMs: 420,
  /** Per move of a scramble, so a long one plays in a few seconds. */
  scrambleMoveMs: 120,
} as const;
