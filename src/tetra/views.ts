import type { ViewPreset } from '../render/scene';
import type { TetraId } from './specs';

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

/** The dipyramid stands with its tips up and down; the UR face looks to the right, UL to the left. */
const DIPYRAMID_VIEWS: Record<TetraView, ViewPreset> = {
  // At the front corner of the triangle, where four faces meet.
  corner: { rows: ROWS, azimuth: 0, elevation: 24 },
  // Straight at the UR face.
  face: { rows: ROWS, azimuth: 60, elevation: 90 - deg(Math.atan(2 / Math.sqrt(3))) },
  // At the middle of the edge between UR and UL.
  edge: { rows: ROWS, azimuth: 0, elevation: 60 },
};

export const viewsOf = (id: TetraId): Record<TetraView, ViewPreset> => (id === 'mf8-oskar-more-madness-pyraminx' ? DIPYRAMID_VIEWS : TETRA_VIEWS);
