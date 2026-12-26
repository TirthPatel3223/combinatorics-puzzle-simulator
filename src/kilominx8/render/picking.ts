/** Pointer position -> face under it -> turn to make. */

import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { type Part, partOnRay } from '../pick';

export class Kilominx8Picker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly toPuzzle = new THREE.Matrix4();
  private readonly ray = new THREE.Ray();

  constructor(
    private readonly stage: Stage,
    /** The group holding the pieces; its frame is the puzzle's. */
    private readonly puzzle: THREE.Group,
  ) {}

  partUnder(clientX: number, clientY: number): Part | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    this.ray.copy(this.raycaster.ray).applyMatrix4(this.toPuzzle.copy(this.puzzle.matrixWorld).invert());
    const { origin: o, direction: d } = this.ray;
    return partOnRay([o.x, o.y, o.z], [d.x, d.y, d.z]);
  }
}
