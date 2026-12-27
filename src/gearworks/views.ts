import type { ViewPreset } from '../render/scene';

export type GearworkView = 'corner' | 'face' | 'edge';
const ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export const VIEWS: Readonly<Record<GearworkView, ViewPreset>> = {
  corner: { rows: ROWS, azimuth: 38, elevation: 31 },
  face: { rows: ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: ROWS, azimuth: 45, elevation: 0 },
};
