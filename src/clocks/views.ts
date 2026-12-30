import type { ViewPreset } from '../render/scene';

/** A clock is looked at straight on only. Which side that shows depends on whether it is turned over (y2), not on the camera. */
export const CLOCK_VIEWS: Record<'front', ViewPreset> = {
  front: { rows: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], azimuth: 0, elevation: 0 },
};
