/**
 * Physical dimensions, spherical cuts, sticker margins, and palette of the DaYan BiYiNiao Cube.
 *
 * Constrained 12-axis sister puzzle to the 16-axis DaYan ShuangFeiYan Cube: removes the 4 hexagonal
 * corner axes (keeping the 4 alternating corners fixed to the core) and keeps the 12 pentagonal
 * turning axes with Td symmetry, 34 moving pieces (+ 4 fixed corners on one stationary frame),
 * and 66 stickers (11 per face).
 */

export {
  ALIGN_TOL,
  CORE_RADIUS,
  EDGE_MM,
  FACE_COLORS,
  LOOK,
  MM,
  PENT_CENTER_DIST,
  PENT_RADIUS,
  SAMPLE_SPACING,
  STRADDLE_TOL,
  TIMING,
} from '../shuangfeiyan/config';

import { EDGE_MM } from '../shuangfeiyan/config';

export const PUZZLE_INFO = {
  name: 'DaYan BiYiNiao',
  year: 2018,
  edgeMm: EDGE_MM,
  axes: 12,
  movingPieces: 34,
  fixedCorners: 4,
  stickers: 66,
} as const;
