/**
 * Watertight Manifold-3D CSG solids and lifted plateau-sliced vinyl stickers for the
 * LanLan Sunflower Cube.
 *
 * Uses the shared spherical-cut solid and plateau sticker builder from `src/shuangfeiyan/render/csg.ts`
 * with Sunflower's calibrated parameters (57 mm, R=0.587, D=1.341, LOOK bevels & insets).
 */

import type { CrossSection, Manifold, ManifoldToplevel } from 'manifold-3d';
import { bodyData, type BodyData, type FilletOptions } from '../../render/fillet';
import {
  type BuiltShape,
  type StickerData,
  buildGenericShapeCsg,
  buildGenericShapeSolid,
  buildPlateauStickerCrossSection as buildGenericPlateauSticker,
} from '../../shuangfeiyan/render/csg';
import { CORE_RADIUS, LOOK, MM } from '../config';
import { CUT_SPHERES } from '../geometry';
import { SHAPES } from '../pieces';

export type { BuiltShape, FilletOptions, StickerData };

const FILLET: FilletOptions = {
  outerRadius: LOOK.bevelMm * MM,
  innerRadius: LOOK.bevelMm * MM * 0.7,
  step: 0.07,
  arcStep: 0.45,
  maxReach: LOOK.bevelMm * MM * 1.4,
  maxTurn: 0.4,
};

const OUTER_FILLET: FilletOptions = {
  outerRadius: LOOK.outerEdgeBevelMm * MM,
  innerRadius: LOOK.bevelMm * MM * 0.7,
  step: 0.07,
  arcStep: 0.45,
  maxReach: LOOK.outerEdgeBevelMm * MM * 1.4,
  maxTurn: 0.4,
};

/** Keep only the single largest connected component (drops < 1.5 mm³ virtual corner slivers on center-core). */
function keepLargest(m: Manifold): Manifold {
  const parts = m.decompose();
  if (parts.length <= 1) {
    parts.forEach((p) => p.delete());
    return m;
  }
  let bestIdx = 0;
  let bestVol = -Infinity;
  for (let i = 0; i < parts.length; i++) {
    const v = parts[i].volume();
    if (v > bestVol) {
      bestVol = v;
      bestIdx = i;
    }
  }
  const winner = parts[bestIdx];
  for (let i = 0; i < parts.length; i++) {
    if (i !== bestIdx) parts[i].delete();
  }
  m.delete();
  return winner;
}

export function buildShapeSolid(
  wasm: ManifoldToplevel,
  shape: number,
  fillet: FilletOptions | null = FILLET,
): Manifold {
  const m = buildGenericShapeSolid(
    wasm,
    SHAPES[shape],
    CUT_SPHERES,
    shape === 0 ? 0 : CORE_RADIUS,
    LOOK.gapMm,
    fillet,
    MM,
    fillet ? OUTER_FILLET : undefined,
  );
  return shape === 0 ? keepLargest(m) : m;
}

export function buildPlateauStickerCrossSection(
  body: Manifold,
  faceIdx: number,
): { plateau: CrossSection; sticker: CrossSection } {
  return buildGenericPlateauSticker(body, faceIdx, LOOK.stickerInsetMm, LOOK.stickerCornerMm, MM);
}

export function buildShapeCsg(wasm: ManifoldToplevel, shape: number): BuiltShape {
  const csg = buildGenericShapeCsg(
    wasm,
    SHAPES[shape],
    CUT_SPHERES,
    shape === 0 ? 0 : CORE_RADIUS,
    LOOK,
    FILLET,
    MM,
    OUTER_FILLET,
  );
  if (shape !== 0) return csg;
  // For center-core: strip virtual corner slivers from body while reusing the exact plateau stickers.
  const solid = buildShapeSolid(wasm, 0, FILLET);
  const smoothed = solid.calculateNormals(0, 35);
  const mesh = smoothed.getMesh();
  const body: BodyData = bodyData(mesh, [], new Map());
  smoothed.delete();
  solid.delete();
  return { body, stickers: csg.stickers };
}
