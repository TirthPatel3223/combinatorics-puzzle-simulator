/** Cuts the kinds of piece of a round-cut puzzle away from the page (meshes.ts). */

import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { loadManifoldKernel } from '../../render/manifold';
import type { TetraModel } from '../pieces';
import { type TetraId, TETRA_SPECS } from '../specs';
import type { RoundSolid } from './csg';
import { solidOfKind } from './meshes';

export interface SolidRequest extends Pick<TetraModel, 'mm' | 'k'> {
  readonly id: TetraId;
  /** Index into the kinds of the puzzle. */
  readonly kind: number;
}
export interface SolidReply {
  readonly kind: number;
  readonly solid: RoundSolid;
}

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<SolidRequest>) => void) | null;
  postMessage(reply: SolidReply): void;
};
const kernel = loadManifoldKernel(wasmUrl);

scope.onmessage = async ({ data: { id, kind, mm, k } }) => {
  const spec = TETRA_SPECS[id];
  scope.postMessage({ kind, solid: solidOfKind(await kernel, { spec, mm, k }, spec.round!.kinds[kind]) });
};
