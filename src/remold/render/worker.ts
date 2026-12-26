/** Builds some pieces of a puzzle away from the page (meshes.ts). */

import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { loadManifoldKernel } from '../../render/manifold';
import type { RemoldId } from '../ids';
import { Model } from '../model';
import { specOf } from '../specs';
import { type BuiltPiece, pieceBuilder } from './csg';

export interface BuildRequest {
  readonly id: RemoldId;
  /** Indices of the model's pieces. */
  readonly pieces: readonly number[];
}
export interface BuildReply {
  readonly piece: number;
  readonly built: BuiltPiece;
}

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<BuildRequest>) => void) | null;
  postMessage(reply: BuildReply, transfer: Transferable[]): void;
};

scope.onmessage = async ({ data: { id, pieces } }) => {
  const [wasm, model] = [await loadManifoldKernel(wasmUrl), new Model(specOf(id))];
  let i = 0;
  for (const built of pieceBuilder(wasm, model, pieces.map((p) => model.pieces[p]))) {
    scope.postMessage({ piece: pieces[i++], built }, [built.positions.buffer, built.normals.buffer, built.indices.buffer, built.paint.buffer] as Transferable[]);
  }
};
