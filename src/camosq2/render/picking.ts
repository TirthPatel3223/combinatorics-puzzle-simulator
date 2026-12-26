/** Pointer position -> what a click there would turn. */

import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { PIECE_COUNT, wedgePiece } from '../geometry';
import { type CamoState, FACES, FACE_AXES, type FaceName, RINGS, type Ring } from '../state';

export type Target = { readonly face: FaceName; readonly ring: Ring | null };

/**
 * A wedge turns its ring if that is whole at the moment. Everything else turns the half on the side that was clicked.
 */
export function targetOf(state: CamoState, piece: number, normal: THREE.Vector3): Target {
  for (const face of state.freeFaces()) {
    for (const ring of RINGS) {
      if (state.ringSlots(face).some((s) => wedgePiece(ring, state.wedges[ring][s]) === piece)) return { face, ring };
    }
  }
  let best: FaceName = 'U';
  let most = -Infinity;
  for (const f of FACES) {
    const d = normal.dot(new THREE.Vector3(...FACE_AXES[f]));
    if (d > most) [best, most] = [f, d];
  }
  return { face: best, ring: null };
}

export class CamoPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  constructor(
    private readonly stage: Stage,
    /** The group holding the piece groups. */
    private readonly puzzle: THREE.Group,
  ) {}

  pick(clientX: number, clientY: number, state: CamoState): Target | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    const hit = this.raycaster.intersectObject(this.puzzle, true)[0];
    const piece = hit?.object.parent?.userData.piece as number | undefined;
    if (piece === undefined || piece >= PIECE_COUNT || !hit.face) return null;
    // The side in the puzzle's own directions, whichever way the scene is turned.
    const inverse = new THREE.Matrix4().copy(this.puzzle.matrixWorld).invert().multiply(hit.object.matrixWorld);
    return targetOf(state, piece, hit.face.normal.clone().transformDirection(inverse));
  }
}
