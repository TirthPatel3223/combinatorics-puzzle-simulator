import * as THREE from 'three';
import type { Grip } from '../model';
import type { DodecaState } from '../state';
import { type DodecaVisual, PICK_LAYER } from './meshes';

/**
 * Finds the part a pointer means. Among the grips the click mode offers, it is the one that holds the
 * piece under the pointer and faces the pointed spot most squarely; free ones come before blocked ones.
 */
export class DodecaPicker {
  private readonly ray = new THREE.Raycaster();
  private readonly meshes: THREE.Mesh[];

  constructor(private readonly el: HTMLElement, private readonly camera: THREE.Camera, private readonly root: THREE.Group, visuals: readonly DodecaVisual[]) {
    this.ray.layers.set(PICK_LAYER);
    this.meshes = visuals.flatMap((v) => (v.pick ? [v.pick] : []));
  }

  pick(x: number, y: number, state: DodecaState): Grip | null {
    const r = this.el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    this.ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.camera);
    const [hit] = this.ray.intersectObjects(this.meshes, false);
    if (!hit) return null;
    const piece = hit.object.userData.pieceId as number;
    const at = this.root.worldToLocal(hit.point.clone()).normalize();
    return bestGrip(state, piece, [at.x, at.y, at.z]);
  }
}

export function bestGrip(state: DodecaState, piece: number, at: readonly [number, number, number]): Grip | null {
  let best: Grip | null = null;
  let top = -Infinity;
  for (const g of state.model.grips) {
    const c = state.check(g.index);
    if ((!c.moving.includes(piece) && !c.blockers.includes(piece)) || (g.rare && !c.ok)) continue;
    const facing = g.n[0] * at[0] + g.n[1] * at[1] + g.n[2] * at[2];
    const score = facing + (c.ok ? 10 : 0);
    if (score > top) [top, best] = [score, g];
  }
  // Of a puzzle cut in halves the far half cannot be held; turning the near one is the same turn.
  if (!best && state.model.spec.halves) for (const g of state.model.grips) {
    const facing = -(g.n[0] * at[0] + g.n[1] * at[1] + g.n[2] * at[2]);
    if (facing > top) [top, best] = [facing, g];
  }
  return best;
}
