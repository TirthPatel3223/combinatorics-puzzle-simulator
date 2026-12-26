/** Builds some pieces of a puzzle away from the page (meshes.ts). */

import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { loadManifoldKernel } from '../../render/manifold';
import type { GridModId } from '../ids';
import { Model } from '../model';
import { specOf } from '../specs';
import { pieceBuilder } from './csg';
import type { BuiltPiece } from './rounded';

export interface BuildRequest {
  readonly id: GridModId;
  /** Indices of the model's pieces. */
  readonly pieces: readonly number[];
}
export interface BuildReply {
  readonly piece: number;
  readonly built: BuiltPiece;
}

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<BuildRequest>) => void) | null;
  postMessage(reply: BuildReply): void;
};

scope.onmessage = async ({ data: { id, pieces } }) => {
  try {
    const [wasm, model] = [await loadManifoldKernel(wasmUrl), new Model(specOf(id))];
    let i = 0;
    // Copied, not handed over: the builder makes later pieces out of these.
    for (const built of pieceBuilder(wasm, model, pieces.map((p) => model.pieces[p]))) scope.postMessage({ piece: pieces[i++], built });
  } catch (e) {
    // Only an error outside the promise reaches the page.
    setTimeout(() => {
      throw e;
    });
  }
};
