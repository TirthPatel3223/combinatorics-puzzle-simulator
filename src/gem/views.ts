import type { ViewPreset } from '../render/scene';

export type GemView = 'corner' | 'face' | 'edge';

const CUBE_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** x = R, y = U, z = F. */
export const CUBE_VIEWS: Record<GemView, ViewPreset> = {
  corner: { rows: CUBE_ROWS, azimuth: 40, elevation: 28 },
  face: { rows: CUBE_ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: CUBE_ROWS, azimuth: 0, elevation: 45 },
};
/** The tetrahedral Gem stands on its DBR hexagon, triangle UFL on top, hexagon UFR in front. */
const TETRA_ROWS: ViewPreset['rows'] = [
  [0, Math.SQRT1_2, -Math.SQRT1_2],
  [-1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)],
  [2 / Math.sqrt(6), 1 / Math.sqrt(6), 1 / Math.sqrt(6)],
];
export const TETRA_VIEWS: Record<GemView, ViewPreset> = {
  corner: { rows: TETRA_ROWS, azimuth: 42, elevation: 30 },
  face: { rows: TETRA_ROWS, azimuth: 0, elevation: 19.47 },
  edge: { rows: TETRA_ROWS, azimuth: 60, elevation: 0 },
};
