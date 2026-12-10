import * as THREE from 'three';
import { MECH_FACES, MECH_FACE_ORDER, type MechFace, toMech } from '../geometry';
import type { Depth } from '../state';
import { type DuoPieceVisual, PICK_LAYER } from './meshes';

/**
 * Which mechanism face a point on the puzzle belongs to. For the whole face layer it is the face the
 * point is deepest inside; for a thin layer only U and D exist, so it is the nearer end of that axis.
 */
export function faceAtPoint(p: readonly [number, number, number], depth: Depth): MechFace {
  const q = toMech(p);
  if (depth !== 0) return q[0] * MECH_FACES.U.sign > 0 ? 'U' : 'D';
  let best: MechFace = 'U';
  let bestValue = -Infinity;
  for (const f of MECH_FACE_ORDER) {
    const { axis, sign } = MECH_FACES[f];
    if (q[axis] * sign > bestValue) {
      bestValue = q[axis] * sign;
      best = f;
    }
  }
  return best;
}

export class DuoPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly meshes: THREE.Mesh[];

  constructor(
    private readonly domElement: HTMLElement,
    private readonly camera: THREE.Camera,
    private readonly root: THREE.Group,
    visuals: readonly DuoPieceVisual[],
  ) {
    this.raycaster.layers.set(PICK_LAYER);
    this.meshes = visuals.map((v) => v.pickMesh);
  }

  /** The mechanism face under a screen position, or null when the pointer misses the puzzle. */
  pick(clientX: number, clientY: number, depth: Depth): MechFace | null {
    const rect = this.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.meshes, false)[0];
    if (!hit) return null;
    const p = this.root.worldToLocal(hit.point.clone());
    return faceAtPoint([p.x, p.y, p.z], depth);
  }
}
