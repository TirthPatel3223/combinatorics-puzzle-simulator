import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { HEXAGONS } from '../geometry';

/** The hexagon whose axis is nearest to a point of the puzzle: the part a click there turns. */
export function partAt(x: number, y: number, z: number): number {
  let best = 0;
  let most = -Infinity;
  HEXAGONS.forEach((n, i) => {
    const d = n[0] * x + n[1] * y + n[2] * z;
    if (d > most) {
      most = d;
      best = i;
    }
  });
  return best;
}

/** Pointer position -> point on the puzzle -> part to turn. */
export class StarminxPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  constructor(
    private readonly stage: Stage,
    /** The group holding the piece groups; its frame is the puzzle's. */
    private readonly puzzle: THREE.Group,
  ) {}

  partUnder(clientX: number, clientY: number): number | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    const hit = this.raycaster.intersectObject(this.puzzle, true)[0];
    if (!hit) return null;
    const p = this.puzzle.worldToLocal(hit.point.clone());
    return partAt(p.x, p.y, p.z);
  }
}
