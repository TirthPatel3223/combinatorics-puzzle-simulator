/** Pointer position -> the corner a click there turns: the one nearest to the point. */

import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { nearestAxis } from '../geometry';

export class DinominxPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  constructor(
    private readonly stage: Stage,
    /** The group holding the piece groups; its frame is the puzzle's. */
    private readonly puzzle: THREE.Group,
  ) {}

  axisUnder(clientX: number, clientY: number): number | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    const hit = this.raycaster.intersectObject(this.puzzle, true)[0];
    if (!hit) return null;
    const p = this.puzzle.worldToLocal(hit.point.clone());
    return nearestAxis([p.x, p.y, p.z]);
  }
}
