/** Pointer position -> the face of the cube under it. */

import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import type { Face } from '../state';

export class OsCubePicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  constructor(
    private readonly stage: Stage,
    private readonly puzzle: THREE.Group,
  ) {}

  pick(clientX: number, clientY: number): Face | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    const hit = this.raycaster.intersectObject(this.puzzle, true)[0];
    if (!hit) return null;
    // The face the point is furthest out along: right for the side walls of a raised tile, too.
    const p = this.puzzle.worldToLocal(hit.point.clone()).toArray();
    const k = [0, 1, 2].reduce((best, i) => (Math.abs(p[i]) > Math.abs(p[best]) ? i : best), 0);
    return ([[4, 5], [0, 1], [2, 3]] as const)[k][p[k] >= 0 ? 0 : 1];
  }
}
