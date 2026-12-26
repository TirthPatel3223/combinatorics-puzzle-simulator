import * as THREE from 'three';
import type { Grip } from '../pieces';
import type { TetraState } from '../state';
import { type TetraVisual, PICK_LAYER } from './meshes';

/**
 * Finds the part a pointer means. Among the grips the click mode offers, it is the one that holds the
 * piece under the pointer and faces the pointed spot most squarely; free ones come before blocked ones.
 */
export class TetraPicker {
  private readonly ray = new THREE.Raycaster();
  private readonly meshes: THREE.Mesh[];

  constructor(private readonly el: HTMLElement, private readonly camera: THREE.Camera, private readonly root: THREE.Group, visuals: readonly TetraVisual[]) {
    this.ray.layers.set(PICK_LAYER);
    this.meshes = visuals.flatMap((v) => (v.pick ? [v.pick] : []));
  }

  pick(x: number, y: number, state: TetraState, offered: (g: Grip) => boolean): Grip | null {
    const r = this.el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    this.ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.camera);
    const [hit] = this.ray.intersectObjects(this.meshes, false);
    if (!hit) return null;
    const piece = hit.object.userData.pieceId as number;
    const at = this.root.worldToLocal(hit.point.clone()).normalize();
    return bestGrip(state, piece, [at.x, at.y, at.z], offered);
  }
}

export function bestGrip(state: TetraState, piece: number, at: readonly [number, number, number], offered: (g: Grip) => boolean): Grip | null {
  let best: Grip | null = null;
  let top = -Infinity;
  for (const g of state.model.grips) {
    if (!offered(g)) continue;
    const c = state.check(g.index);
    if (!c.moving.includes(piece) && !c.blockers.includes(piece)) continue;
    const facing = g.normal[0] * at[0] + g.normal[1] * at[1] + g.normal[2] * at[2];
    // A slice through the middle is meant most clearly far from its axis.
    const middle = g.hi !== null && Math.abs(g.hi + g.lo) < 1e-9;
    const score = (middle ? 1 - Math.abs(facing) : facing) + (c.ok ? 10 : 0);
    if (score > top) [top, best] = [score, g];
  }
  return best;
}
