import type { ViewPreset } from '../render/scene';

export type SkewbView = 'corner' | 'face' | 'edge';
const ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** The corner view looks at a pronged corner, as the shop photos do. */
export const VIEWS: Readonly<Record<SkewbView, ViewPreset>> = {
  corner: { rows: ROWS, azimuth: 38, elevation: 31 },
  face: { rows: ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: ROWS, azimuth: 45, elevation: 0 },
};
