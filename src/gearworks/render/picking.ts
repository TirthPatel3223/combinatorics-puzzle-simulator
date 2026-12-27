import * as THREE from 'three';
import type { Machine, Move, State } from '../machine';
import { type GearworkVisuals, PICK_LAYER } from './meshes';

/** Finds the clockwise turn for the point under the pointer. */
export class GearworkPicker {
  private readonly ray = new THREE.Raycaster();
  private readonly meshes: THREE.Mesh[];

  constructor(private readonly el: HTMLElement, private readonly camera: THREE.Camera, private readonly root: THREE.Group, private readonly machine: Machine, v: GearworkVisuals) {
    this.ray.layers.set(PICK_LAYER);
    this.meshes = v.bodies.map((b) => b.pick);
  }

  pick(x: number, y: number, s: State): Move | null {
    const r = this.el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    this.ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.camera);
    const [hit] = this.ray.intersectObjects(this.meshes, false);
    if (!hit) return null;
    const at = this.root.worldToLocal(hit.point.clone());
    // the face that was hit counts, not the direction from the middle: a tower on top belongs to the top
    return this.machine.touch(s, hit.object.userData.body as number, [at.x, at.y, at.z]);
  }
}
