import type { ViewPreset } from '../render/scene';
import type { DodecaSpec } from './specs';

export type DodecaView = 'corner' | 'face' | 'edge';
const deg = (r: number) => (r * 180) / Math.PI;
const ROWS: ViewPreset['rows'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** The Megaminx's views: straight at the corner between U, F and R, at the F face, and at the edge between F and R. */
const DODECA: Record<DodecaView, ViewPreset> = {
  corner: { rows: ROWS, azimuth: 36, elevation: deg(Math.asin(1.8944 / 2.384)) },
  face: { rows: ROWS, azimuth: 0, elevation: deg(Math.atan(0.5)) },
  edge: { rows: ROWS, azimuth: 36, elevation: deg(Math.asin(0.8944 / 1.7013)) },
};
const CUBE: Record<DodecaView, ViewPreset> = {
  corner: { rows: ROWS, azimuth: 45, elevation: 35.264 },
  face: { rows: ROWS, azimuth: 0, elevation: 0 },
  edge: { rows: ROWS, azimuth: 45, elevation: 0 },
};
export const viewsOf = (spec: DodecaSpec): Record<DodecaView, ViewPreset> => (spec.group.length === 60 ? DODECA : CUBE);
