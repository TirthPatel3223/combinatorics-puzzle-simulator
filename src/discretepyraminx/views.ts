import type { ViewPreset } from '../render/scene';

const S2 = Math.SQRT1_2;
const S3 = 1 / Math.sqrt(3);
const S6 = 1 / Math.sqrt(6);

export type DiscreteView = 'corner' | 'face' | 'edge';

/**
 * Camera presets in the puzzle frame. The tetrahedron is the cube's corners (1,1,1) U, (1,-1,-1) F,
 * (-1,1,-1) R and (-1,-1,1) L. Tip up: U up, F towards the viewer. Face-on: the green face (opposite F)
 * straight on, U up, so R is on the left and L on the right (as in the shop photos). Edge-on: down the z axis.
 */
export const DISCRETE_VIEWS: Readonly<Record<DiscreteView, ViewPreset>> = {
  corner: {
    rows: [
      [0, S2, -S2],
      [S3, S3, S3],
      [2 * S6, -S6, -S6],
    ],
    // Looking at the F tip: the three faces round it are all in view, U up.
    azimuth: 0,
    elevation: 16,
  },
  face: {
    rows: [
      [0, -S2, S2],
      [2 * S6, S6, S6],
      [-S3, S3, S3],
    ],
    azimuth: 0,
    elevation: 0,
  },
  edge: {
    rows: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    azimuth: 0,
    elevation: 0,
  },
};
