/**
 * Watertight 3D CSG body & centred vinyl sticker generation for all 5 canonical shapes of
 * LanLan Flower Copter using `manifold-3d`, reusing the shared spherical fillet + plateau-slicing pipeline.
 */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import type { FilletOptions } from '../../render/fillet';
import {
  type BuiltShape,
  type StickerData,
  buildGenericShapeCsg,
  buildGenericShapeSolid,
} from '../../shuangfeiyan/render/csg';
import { CORE_RADIUS, LOOK, MM } from '../config';
import { CUT_SPHERES } from '../geometry';
import { SHAPES } from '../pieces';

export type { BuiltShape, StickerData };

export const DEFAULT_FILLET: FilletOptions = {
  outerRadius: LOOK.bevelMm * MM,
  innerRadius: 0.28 * MM,
  step: 0.45 * MM,
  arcStep: (15 * Math.PI) / 180,
  maxReach: 0.42 * MM,
};

const OUTER_EDGE_FILLET: FilletOptions = {
  outerRadius: LOOK.outerEdgeBevelMm * MM,
  innerRadius: LOOK.outerEdgeBevelMm * MM,
  step: 0.55 * MM,
  arcStep: (15 * Math.PI) / 180,
};

export function buildShapeSolid(
  wasm: ManifoldToplevel,
  shapeIndex: number,
  fillet: FilletOptions | null = DEFAULT_FILLET,
): Manifold {
  return buildGenericShapeSolid(wasm, SHAPES[shapeIndex], CUT_SPHERES, CORE_RADIUS, LOOK.gapMm, fillet, MM, OUTER_EDGE_FILLET);
}

export function buildShapeCsg(
  wasm: ManifoldToplevel,
  shapeIndex: number,
  fillet: FilletOptions | null = DEFAULT_FILLET,
): BuiltShape {
  return buildGenericShapeCsg(wasm, SHAPES[shapeIndex], CUT_SPHERES, CORE_RADIUS, LOOK, fillet, MM, OUTER_EDGE_FILLET);
}
