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
  /** Algorithms of two to four turns in the first part, and turns in the second. */
  algorithms: 40,
  phraseTurns: 16,
  /** Algorithms weighed against each other at each step. */
  choices: 40,
  /** Weight of an edge-kite pair in that choice, the kind that is hardest to part. */
  edgeKite: 3,
  /** An algorithm is only used if this many faces can turn after it, a later turn if minFreeFaces can. */
  openFaces: 10,
  minFreeFaces: 4,
} as const;

export const TIMING = {
  /** A 72° turn; other angles scale from it. */
  turnMs: 340,
  scrambleMoveMs: 55,
} as const;
