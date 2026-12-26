/**
 * Three.js geometry and piece-visual assembly for the LanLan Sunflower Cube.
 */

import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { baked } from '../../render/baked';
import { loadManifoldKernel } from '../../render/manifold';
import {
  type PieceVisual,
  type ShuangFeiYanSceneAssets,
  buildGenericPieceVisuals,
  pieceQuaternion,
} from '../../shuangfeiyan/render/meshes';
import { CORE_RADIUS, FACE_COLORS, LOOK } from '../config';
import { FACE_NAMES } from '../geometry';
import { PIECES, SHAPES } from '../pieces';
import { type BuiltShape, buildShapeCsg } from './csg';

export type { PieceVisual };
export type SunflowerSceneAssets = ShuangFeiYanSceneAssets;
export { pieceQuaternion };

export async function loadSunflowerShapes(): Promise<readonly BuiltShape[]> {
  return baked('sunflower', 'lanlan-sunflower-cube', async () => {
    const wasm = await loadManifoldKernel(wasmUrl);
    return SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  });
}

export function buildPieceVisuals(shapes: readonly BuiltShape[]): SunflowerSceneAssets {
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
