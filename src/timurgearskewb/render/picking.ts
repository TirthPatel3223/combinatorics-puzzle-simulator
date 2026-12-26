/** Pointer position -> piece under it -> turn to make. */

import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { cornerAt } from '../pick';
import type { TimurGearSkewbState } from '../state';

export class TimurGearSkewbPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  constructor(
    private readonly stage: Stage,
    /** The group holding the piece groups; its frame is the puzzle's. */
    private readonly puzzle: THREE.Group,
  ) {}

  /** The corner whose turn a click or hover at the pointer would make, or null. */
  cornerUnder(clientX: number, clientY: number, state: TimurGearSkewbState): number | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    const hit = this.raycaster.intersectObject(this.puzzle, true)[0];
    if (!hit) return null;
    const piece = hit.object.parent?.userData.piece as number | undefined;
    if (piece === undefined) return null;
    const p = this.puzzle.worldToLocal(hit.point.clone());
    return cornerAt(state, piece, [p.x, p.y, p.z]);
  }
}
