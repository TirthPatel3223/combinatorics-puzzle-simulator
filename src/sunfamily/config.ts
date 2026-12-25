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
  /** The search that parts neighbours: see PartingOptions in parting.ts. */
  partingTurns: 200,
  stuck: 1,
  others: 0.04,
  tries: 0.4,
  openFaces: 10,
  runs: 5,
  /** How many faces must stay free after each turn of the jumbling walk. */
  minFreeFaces: 4,
} as const;

export const TIMING = {
  /** A 72° turn; other angles scale from it. */
  turnMs: 340,
  scrambleMoveMs: 55,
} as const;
