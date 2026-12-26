import type { ViewPreset } from '../render/scene';

export type OctaView = 'corner' | 'face' | 'edge';

const ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** x = R, y = U, z = F are corners of the octahedron. Face-on looks straight at UFR, Edge at the edge UF. */
export const VIEWS: Record<OctaView, ViewPreset> = {
  corner: { rows: ROWS, azimuth: 27, elevation: 21 },
  face: { rows: ROWS, azimuth: 45, elevation: 35.264 },
  edge: { rows: ROWS, azimuth: 0, elevation: 45 },
};
