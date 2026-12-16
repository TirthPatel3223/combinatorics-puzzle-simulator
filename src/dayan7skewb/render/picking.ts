/** Pointer position -> piece under it -> turn to make. */

import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import type { Depth } from '../geometry';
import { type Part, partAt } from '../pick';
import type { Dayan7SkewbState } from '../state';

export class Dayan7SkewbPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  /** The last look-up hit a piece that no turn of that depth carries. */
  uncarried = false;

  constructor(
    private readonly stage: Stage,
    /** The group holding the piece groups; its frame is the puzzle's. */
    private readonly puzzle: THREE.Group,
  ) {}

  partUnder(clientX: number, clientY: number, state: Dayan7SkewbState, depth: Depth): Part | null {
    this.uncarried = false;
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
    const part = partAt(state, piece, [p.x, p.y, p.z], depth);
    this.uncarried = part === null;
    return part;
  }
}
