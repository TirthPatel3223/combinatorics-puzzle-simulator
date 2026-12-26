import * as THREE from 'three';
import { type Vec3, dot } from '../../puzzle/vec';
import { CORNERS } from '../geometry';
import type { TimurGearSkewbState } from '../state';
import { PICK_LAYER, type SkewbVisuals } from './meshes';

/** Of the corners whose turn would carry the piece, the one nearest to the direction that was touched. */
export function cornerFor(s: TimurGearSkewbState, piece: number, at: Vec3): number {
  let best = -1;
  CORNERS.forEach((c, i) => {
    if (dot(s.at(piece), c.vertex) > 0 && (best < 0 || dot(at, c.vertex) > dot(at, CORNERS[best].vertex))) best = i;
  });
  return best;
}

export class TimurGearSkewbPicker {
  private readonly ray = new THREE.Raycaster();
  private readonly meshes: THREE.Mesh[];

  constructor(private readonly el: HTMLElement, private readonly camera: THREE.Camera, private readonly root: THREE.Group, v: SkewbVisuals) {
    this.ray.layers.set(PICK_LAYER);
    this.meshes = v.bodies.map((b) => b.pick);
  }

  pick(x: number, y: number, s: TimurGearSkewbState): number | null {
    const r = this.el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    this.ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.camera);
    const [hit] = this.ray.intersectObjects(this.meshes, false);
    if (!hit) return null;
    const at = this.root.worldToLocal(hit.point.clone());
    return cornerFor(s, hit.object.userData.piece as number, [at.x, at.y, at.z]);
  }
}
