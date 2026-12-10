/**
 * Watertight 3D CSG body & centred vinyl sticker generation for all 6 canonical shapes of
 * LanLan Butterflower Cube using `manifold-3d`, reusing the ShuangFeiYan fillet + plateau-slicing pipeline.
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
  innerRadius: 0.30 * MM,
  step: 0.45 * MM,
  arcStep: (15 * Math.PI) / 180,
  maxReach: 0.45 * MM,
};

const OUTER_EDGE_FILLET: FilletOptions = {
  outerRadius: LOOK.outerEdgeBevelMm * MM,
  innerRadius: LOOK.outerEdgeBevelMm * MM,
  step: 0.55 * MM,
  arcStep: (15 * Math.PI) / 180,
};

/** Corner-hub is ~1.1 mm at (1,1,1), so it uses a gentle 0.22 mm bevel to preserve watertight volume. */
const HUB_FILLET: FilletOptions = {
  outerRadius: 0.22 * MM,
  innerRadius: 0.20 * MM,
  step: 0.25 * MM,
  arcStep: (18 * Math.PI) / 180,
  maxReach: 0.24 * MM,
};

const HUB_OUTER_FILLET: FilletOptions = {
  outerRadius: 0.24 * MM,
  innerRadius: 0.24 * MM,
  step: 0.25 * MM,
  arcStep: (18 * Math.PI) / 180,
};

function filletsFor(shapeIndex: number, fillet: FilletOptions | null): [FilletOptions | null, FilletOptions] {
  if (!fillet) return [null, OUTER_EDGE_FILLET];
  if (SHAPES[shapeIndex].name === 'corner-hub') return [HUB_FILLET, HUB_OUTER_FILLET];
  return [fillet, OUTER_EDGE_FILLET];
}

export function buildShapeSolid(
  wasm: ManifoldToplevel,
  shapeIndex: number,
  fillet: FilletOptions | null = DEFAULT_FILLET,
): Manifold {
  const [f, outer] = filletsFor(shapeIndex, fillet);
  return buildGenericShapeSolid(wasm, SHAPES[shapeIndex], CUT_SPHERES, CORE_RADIUS, LOOK.gapMm, f, MM, outer);
}

export function buildShapeCsg(
  wasm: ManifoldToplevel,
  shapeIndex: number,
  fillet: FilletOptions | null = DEFAULT_FILLET,
): BuiltShape {
  const [f, outer] = filletsFor(shapeIndex, fillet);
  return buildGenericShapeCsg(wasm, SHAPES[shapeIndex], CUT_SPHERES, CORE_RADIUS, LOOK, f, MM, outer);
}
