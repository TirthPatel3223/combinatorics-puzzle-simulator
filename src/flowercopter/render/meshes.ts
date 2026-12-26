/**
 * Three.js geometry and piece-visual assembly for the LanLan Flower Copter.
 *
 * Builds the 5 canonical rounded CSG shapes once and instantiates all 92 moving/stickered pieces
 * plus a black central core sphere.
 */

import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { baked } from '../../render/baked';
import { loadManifoldKernel } from '../../render/manifold';
import {
  type PieceVisual,
  type ShuangFeiYanSceneAssets as FlowerCopterSceneAssets,
  buildGenericPieceVisuals,
  pieceQuaternion,
} from '../../shuangfeiyan/render/meshes';
import { CORE_RADIUS, FACE_COLORS, LOOK } from '../config';
import { FACE_NAMES } from '../geometry';
import { PIECES, SHAPES } from '../pieces';
import { type BuiltShape, buildShapeCsg } from './csg';

export type { FlowerCopterSceneAssets, PieceVisual };
export { pieceQuaternion };

export async function loadFlowerCopterShapes(): Promise<readonly BuiltShape[]> {
  return baked('flowercopter', 'lanlan-flower-copter', async () => {
    const wasm = await loadManifoldKernel(wasmUrl);
    return SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  });
}

export function buildPieceVisuals(shapes: readonly BuiltShape[]): FlowerCopterSceneAssets {
  return buildGenericPieceVisuals(
    shapes,
    SHAPES,
    PIECES,
    FACE_NAMES,
    FACE_COLORS,
    CORE_RADIUS,
    LOOK.plasticColor,
  );
}
