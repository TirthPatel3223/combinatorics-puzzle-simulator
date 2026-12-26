/** Pointer position -> piece under it -> the turn a click would make. */

import * as THREE from 'three';
import { type Vec3, dot } from '../../puzzle/vec';
import type { Stage } from '../../render/scene';
import type { State } from '../state';
import type { SceneAssets } from './meshes';

/**
 * The turn a click on a piece means: of the layers that hold it, the free one that faces the same way as the spot that
 * was clicked. A layer that stands askew offers its line-up turn, and a blocked one is returned to say so.
 */
export function gripAt(state: State, piece: number, facing: Vec3): number {
  const { grips } = state.model.spec;
  const ids = [...grips.keys()].filter((g) => !grips[g].wide);
  const held = ids.filter((g) => state.side(g, piece) === 1);
  const free = new Set(held.filter((g) => state.canTurn(g)));
  const plain = held.filter((g) => !grips[g].odd);
  const list = [plain.filter((g) => free.has(g)), held.filter((g) => free.has(g)), plain, held, ids].find((l) => l.length)!;
  return list.reduce((a, b) => (dot(facing, grips[b].axis) > dot(facing, grips[a].axis) + 1e-9 ? b : a));
}

export class Picker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly meshes: THREE.Mesh[];

  constructor(
    private readonly stage: Stage,
    assets: SceneAssets,
  ) {
    this.meshes = assets.visuals.map((v) => v.mesh);
  }

  gripUnder(clientX: number, clientY: number, state: State): number | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    const hit = this.raycaster.intersectObjects(this.meshes, false)[0];
    if (!hit) return null;
    const n = hit.face!.normal.clone().applyQuaternion(hit.object.quaternion);
    return gripAt(state, hit.object.userData.piece as number, [n.x, n.y, n.z]);
  }
}
