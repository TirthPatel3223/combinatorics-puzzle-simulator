import type { ViewPreset } from '../render/scene';

export type GearOctaView = 'corner' | 'face' | 'edge';
const ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** Face-on looks straight at the red face UFR, Edge at the edge piece UF. */
export const VIEWS: Record<GearOctaView, ViewPreset> = {
  corner: { rows: ROWS, azimuth: 27, elevation: 21 },
  face: { rows: ROWS, azimuth: 45, elevation: 35.264 },
  edge: { rows: ROWS, azimuth: 0, elevation: 45 },
};
