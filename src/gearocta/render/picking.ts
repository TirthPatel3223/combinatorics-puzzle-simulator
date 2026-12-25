import * as THREE from 'three';
import type { CornerId } from '../geometry';
import { nearestCorner } from '../pieces';
import { type GearOctaVisuals, PICK_LAYER } from './meshes';

/** Finds the corner a pointer means: the one nearest to the spot it touches. */
export class GearOctaPicker {
  private readonly ray = new THREE.Raycaster();
  private readonly meshes: THREE.Mesh[];

  constructor(private readonly el: HTMLElement, private readonly camera: THREE.Camera, private readonly root: THREE.Group, v: GearOctaVisuals) {
    this.ray.layers.set(PICK_LAYER);
    this.meshes = [...v.pieces, ...v.carriers.map((c) => c.visual)].map((x) => x.pick);
  }

  pick(x: number, y: number): CornerId | null {
    const r = this.el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    this.ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.camera);
    const [hit] = this.ray.intersectObjects(this.meshes, false);
    if (!hit) return null;
    const at = this.root.worldToLocal(hit.point.clone()).normalize();
    return nearestCorner([at.x, at.y, at.z]);
  }
}
