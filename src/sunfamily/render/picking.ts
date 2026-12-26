/** Pointer position -> face under it. */

import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import type { FaceGeometry } from '../geometry';

export class FacePicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  constructor(
    private readonly stage: Stage,
    /** The group holding the piece groups; its frame is the puzzle's. */
    private readonly puzzle: THREE.Group,
    private readonly faces: readonly FaceGeometry[],
  ) {}

  faceUnder(clientX: number, clientY: number): number | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    const hit = this.raycaster.intersectObject(this.puzzle, true)[0];
    if (!hit) return null;
    const p = this.puzzle.worldToLocal(hit.point.clone());
    // the face plane the point is highest on (a hollow corner's stickers go with the nearest face)
    let best = 0;
    let top = -Infinity;
    this.faces.forEach((f, i) => {
      const h = p.x * f.normal[0] + p.y * f.normal[1] + p.z * f.normal[2] - f.distance;
      if (h > top) [best, top] = [i, h];
    });
    return best;
  }
}
