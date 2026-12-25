/**
 * Constants shared by the three puzzles. The cuts, bevels and stickers are the Sunminx's
 * (src/sunminx/config.ts), because the pieces are.
 */

export { LOOK, MM } from '../sunminx/config';

/** Distance of the faces from the centre in the scene (the camera frames a puzzle about 2.2 wide). */
export const SCENE_SCALE = 1.1;

/** Two faces are neighbours when their normals make an angle in this range (degrees). */
export const NEIGHBOUR_ANGLE = [54, 72] as const;

export const SCRAMBLE = {
  /** A turn is only kept if this many faces can still turn after it. */
  minFreeFaces: 4,
} as const;

export const TIMING = {
  /** A 72° turn; other angles scale from it. */
  turnMs: 340,
  scrambleMoveMs: 55,
} as const;
