import type { ViewPreset } from '../render/scene';

const rows: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

/** Exactly three views, as on every puzzle: from a corner, straight on, and along the rim, where the wheels look out. */
export const CLOCK_VIEWS: Record<'corner' | 'face' | 'edge', ViewPreset> = {
  corner: { rows, azimuth: 30, elevation: 20 },
  face: { rows, azimuth: 0, elevation: 0 },
  edge: { rows, azimuth: 62, elevation: 12 },
};
