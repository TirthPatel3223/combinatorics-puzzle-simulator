/** Pointer position -> ray in puzzle frame -> cut under the pointer. */

import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { cutAt, hitPiece } from '../pick';
import type { MasterCloverState } from '../state';

export class MasterCloverPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly inverse = new THREE.Matrix4();

  constructor(private readonly stage: Stage) {}

  cutUnder(clientX: number, clientY: number, state: MasterCloverState, wide: boolean): number | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    const ray = this.raycaster.ray.clone().applyMatrix4(this.inverse.copy(this.stage.root.matrixWorld).invert());
    const { origin: o, direction: d } = ray;
    const hit = hitPiece(state, [o.x, o.y, o.z], [d.x, d.y, d.z]);
    return hit ? cutAt(state, hit, wide) : null;
  }
}
