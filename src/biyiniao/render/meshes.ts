/**
 * Three.js geometry and piece-visual assembly for the DaYan BiYiNiao Cube.
 *
 * Reuses the shared manifold-3d fillet & vinyl-sticker CSG pipeline from `src/shuangfeiyan/render/`
 * across the 4 moving piece shapes plus the stationary 4-corner core frame (`fixed-frame`).
 */

import type { Manifold, ManifoldToplevel } from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { baked } from '../../render/baked';
import type { FilletOptions } from '../../render/fillet';
import { loadManifoldKernel } from '../../render/manifold';
import {
  type BuiltShape,
  DEFAULT_FILLET,
  buildGenericShapeCsg,
  buildGenericShapeSolid,
  buildPlateauStickerCrossSection,
} from '../../shuangfeiyan/render/csg';
import {
  type PieceVisual,
  type ShuangFeiYanSceneAssets,
  buildGenericPieceVisuals,
  pieceQuaternion,
} from '../../shuangfeiyan/render/meshes';
import { CORE_RADIUS, FACE_COLORS, LOOK } from '../config';
import { CUT_SPHERES, FACE_NAMES } from '../geometry';
import { PIECES, SHAPES } from '../pieces';

export {
  buildPlateauStickerCrossSection,
  DEFAULT_FILLET,
  pieceQuaternion,
  type BuiltShape,
  type PieceVisual,
  type ShuangFeiYanSceneAssets as BiYiNiaoSceneAssets,
};

export function buildShapeSolid(
  wasm: ManifoldToplevel,
  shapeIndex: number,
  fillet: FilletOptions | null = DEFAULT_FILLET,
): Manifold {
  return buildGenericShapeSolid(wasm, SHAPES[shapeIndex], CUT_SPHERES, CORE_RADIUS, LOOK.gapMm, fillet);
}

export function buildShapeCsg(
  wasm: ManifoldToplevel,
  shapeIndex: number,
  fillet: FilletOptions | null = DEFAULT_FILLET,
): BuiltShape {
  return buildGenericShapeCsg(wasm, SHAPES[shapeIndex], CUT_SPHERES, CORE_RADIUS, LOOK, fillet);
}

export async function loadBiYiNiaoShapes(): Promise<readonly BuiltShape[]> {
  return baked('biyiniao', 'dayan-biyiniao', async () => {
    const wasm = await loadManifoldKernel(wasmUrl);
    return SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  });
}

export function buildPieceVisuals(shapes: readonly BuiltShape[]): ShuangFeiYanSceneAssets {
  return buildGenericPieceVisuals(shapes, SHAPES, PIECES, FACE_NAMES, FACE_COLORS, CORE_RADIUS, LOOK.plasticColor);
}
