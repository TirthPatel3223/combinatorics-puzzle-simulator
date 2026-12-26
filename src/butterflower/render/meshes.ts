/**
 * Three.js geometry and piece-visual assembly for the LanLan Butterflower Cube.
 *
 * Builds the 6 canonical rounded CSG shapes once and instantiates all 100 moving pieces
 * (84 stickered pieces + 8 corner hubs + 8 internal wedges) plus a black central core sphere.
 */

import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { baked } from '../../render/baked';
import { loadManifoldKernel } from '../../render/manifold';
import {
  type PieceVisual,
  type ShuangFeiYanSceneAssets as ButterflowerSceneAssets,
  buildGenericPieceVisuals,
  pieceQuaternion,
} from '../../shuangfeiyan/render/meshes';
import { CORE_RADIUS, FACE_COLORS, LOOK } from '../config';
import { FACE_NAMES } from '../geometry';
import { PIECES, SHAPES } from '../pieces';
import { type BuiltShape, buildShapeCsg } from './csg';

export type { ButterflowerSceneAssets, PieceVisual };
export { pieceQuaternion };

export async function loadButterflowerShapes(): Promise<readonly BuiltShape[]> {
  return baked('butterflower', 'lanlan-butterflower-cube', async () => {
    const wasm = await loadManifoldKernel(wasmUrl);
    return SHAPES.map((_, i) => buildShapeCsg(wasm, i));
  });
}

export function buildPieceVisuals(shapes: readonly BuiltShape[]): ButterflowerSceneAssets {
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
