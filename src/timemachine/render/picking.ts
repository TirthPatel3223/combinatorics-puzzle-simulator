/** Pointer position -> the piece under it, and the face the pointer is on. */

import * as THREE from 'three';
import type { Stage } from '../../render/scene';

export interface Picked {
  readonly kind: 'corner' | 'ring';
  readonly id: number;
  /** Where the ray met the puzzle, in the puzzle's own frame. */
  readonly point: THREE.Vector3;
}

export class TimeMachinePicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  constructor(
    private readonly stage: Stage,
    /** The group holding the piece groups. */
    private readonly puzzle: THREE.Group,
  ) {}

  pick(clientX: number, clientY: number): Picked | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    for (const hit of this.raycaster.intersectObject(this.puzzle, true)) {
      // The digits are transparent decals: look through to the sticker below them.
      let o: THREE.Object3D | null = hit.object;
      while (o && !o.userData.piece) o = o.parent;
      const piece = o?.userData.piece as { kind: 'corner' | 'ring'; id: number } | undefined;
      if (piece) return { ...piece, point: this.puzzle.worldToLocal(hit.point.clone()) };
    }
    return null;
  }
}
