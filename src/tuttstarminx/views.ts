import type { ViewPreset } from '../render/scene';
import { HEXAGONS } from './geometry';

export type ViewId = 'corner' | 'face' | 'edge';

const DEG = 180 / Math.PI;
const IDENTITY_ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** Direction of the vertex where the white pentagon meets A1 and A5 (both in the plane x = 0). */
const [A1, A5] = [HEXAGONS[0], HEXAGONS[4]];
const midEdge = Math.atan2(A1[1] + A5[1], A1[2] + A5[2]);
export const STARMINX_VIEWS: Readonly<Record<ViewId, ViewPreset>> = {
  // The vertex where the white pentagon, orange (A1) and purple (A5) meet: 23.3° beyond the middle of their edge.
  corner: { rows: IDENTITY_ROWS, azimuth: 0, elevation: (midEdge + Math.asin(0.5 / 2.478018658945341)) * DEG },
  // Straight at the white pentagon with dark red (A3) above it, as in the maker's photos.
  face: { rows: [[1, 0, 0], [0, 0, -1], [0, 1, 0]], azimuth: 0, elevation: 0 },
  // The edge between orange (A1) and purple (A5).
  edge: { rows: IDENTITY_ROWS, azimuth: 0, elevation: midEdge * DEG },
};
