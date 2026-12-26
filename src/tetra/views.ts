import type { ViewPreset } from '../render/scene';

export type TetraView = 'corner' | 'face' | 'edge';

const deg = (r: number) => (r * 180) / Math.PI;
const ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** The same three views as the Pyraminx: U is up and the F face is towards +z. */
export const TETRA_VIEWS: Record<TetraView, ViewPreset> = {
  // At the front-right corner: the F, right and bottom faces.
  corner: { rows: ROWS, azimuth: 60, elevation: -deg(Math.asin(1 / 3)) },
  // Straight at the F face.
  face: { rows: ROWS, azimuth: 0, elevation: deg(Math.asin(1 / 3)) },
  // At the middle of the edge between F and the right face.
  edge: { rows: ROWS, azimuth: 60, elevation: deg(Math.asin(1 / Math.sqrt(3))) },
};
