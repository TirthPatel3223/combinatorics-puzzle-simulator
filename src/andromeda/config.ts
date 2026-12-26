/**
 * Constants of the LanLan Andromeda Cube (David Pitcher's design, mass-produced by LanLan).
 * Change them here only.
 *
 * Model units: the cube is [-1, 1]^3, so 1 unit = half the edge length. See docs/andromeda-cube.md
 * for where each number comes from.
 */

/** Edge length of the mass-produced LanLan puzzle (TwistyPuzzles museum: 57 mm; sellers say 58 mm). */
export const EDGE_MM = 57;

/** Model units per millimetre. */
export const MM = 2 / EDGE_MM;

/**
 * Every cut is a sphere. Its centre lies on the turning axis, CUT_CENTER from the middle of the cube,
 * and its radius is CUT_RADIUS. A turn moves what lies inside that ball. Both values are a fit to
 * rectified photos of the LanLan puzzle (median error 2 px on an 800 px face, 0.14 mm).
 */
export const CUT_CENTER = 1.6834;
export const CUT_RADIUS = 0.9774;

/** Radius of the fixed round core that shows through the gaps. The cuts reach no deeper than 0.706. */
export const CORE_R = 0.69;

/**
 * A piece counts as crossing a cut only if it reaches past it by more than this (units; 0.34 mm).
 * In random walks, straddle depths are either zero (exact alignment) or at least 0.03, with one
 * exception: a near miss of 0.0076 (0.21 mm), less than the gap between real pieces. The tolerance
 * sits in that empty band, above the error of the surface samples.
 */
export const STRADDLE_TOL = 0.012;

/** Spacing of the surface sample points used for legality checks (units). */
export const SAMPLE_SPACING = 0.012;

export type CubeFaceId = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';
export const CUBE_FACES: readonly CubeFaceId[] = ['U', 'D', 'F', 'B', 'R', 'L'];

/** Solved colours: white–yellow, green–blue, red–orange opposite, as on the LanLan sticker set. */
export const FACE_COLORS: Readonly<Record<CubeFaceId, string>> = {
  U: '#f5f5f2', // white
  D: '#ffd21f', // yellow
  F: '#11a94f', // green
  B: '#1557d6', // blue
  R: '#d0142c', // red
  L: '#ff6a13', // orange
};

export const PUZZLE_INFO = {
  id: 'lanlan-andromeda-cube',
  name: 'LanLan Andromeda Cube',
  designer: 'David Pitcher',
  manufacturer: 'LanLan',
  year: 2017,
  edgeMm: EDGE_MM,
  axes: 24,
  movingPieces: 116,
  totalStickers: 192,
} as const;

/** Physical look in millimetres (converted with MM). Sticker margins fitted to the photos. */
export const LOOK = {
  bodyColor: '#141416',
  coreColor: '#0b0b0d',
  gapMm: 0.3, // gap between neighbouring pieces
  stickerOuterMarginMm: 1.0, // from the cube's edge to the sticker
  stickerCutMarginMm: 1.5, // from a cut line to the sticker
  stickerCornerMm: 0.8, // sticker corner rounding
  stickerLiftMm: 0.06,
  edgeRoundMm: 0.4, // where a cut meets a face, and the cube's own edges
  cutRoundMm: 0.22, // where two cuts (or a cut and the core) meet
  filletStepMm: 0.7,
  filletArcStepDeg: 18,
};

export const TIMING = {
  /** Duration of a turn to the farthest stop; shorter turns are a little quicker. */
  turnMs: 340,
  scrambleStepMs: 90,
  /** The turns that mix the puzzle in cube shape; there are about 500. */
  scrambleMixMs: 60,
  undoStepMs: 170,
} as const;
