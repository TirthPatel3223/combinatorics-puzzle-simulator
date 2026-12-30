/**
 * The one look of every mirror and ghost puzzle: black plastic, silver stickers. Such a puzzle is solved by its shape, so its
 * colours say nothing, and all of them wear the same. The stickers follow the piece they lie on (fitted.ts).
 */

import type { MeshPhysicalMaterialParameters } from 'three';

export const SILVER = '#bfc3c9';
export const BLACK = '#17181b';

export interface SilverLook {
  readonly plastic: string;
  readonly border: number;
  readonly corner: number;
  readonly round: number;
  readonly silver: true;
}

/** The look from its border: what is black from the middle of a groove to the sticker beside it. A little less than half of that is the rounded edge, the rest lies flat. */
export const silver = (border: number): SilverLook => ({ plastic: BLACK, border, corner: 0.3 * border, round: 0.45 * border, silver: true });

/** Brushed foil: matte enough that no side burns out white when it faces the light, bright enough that the shape can be read. */
export const SILVER_STICKER: MeshPhysicalMaterialParameters = { vertexColors: true, roughness: 0.5, metalness: 0.3, envMapIntensity: 1 };
