/** Pointer position -> the piece under it. */

import * as THREE from 'three';
import type { Stage } from '../../render/scene';

export class Square1Picker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  constructor(
    private readonly stage: Stage,
    /** The group holding the piece groups. */
    private readonly puzzle: THREE.Group,
  ) {}

  pieceUnder(clientX: number, clientY: number): number | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    const hit = this.raycaster.intersectObject(this.puzzle, true)[0];
    return (hit?.object.parent?.userData.piece as number | undefined) ?? null;
  }
}
