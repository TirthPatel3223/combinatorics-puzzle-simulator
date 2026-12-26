/** Pointer position -> piece under it -> corner a click would turn. */

import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { axisAt } from '../pick';
import type { CloverOctState } from '../state';
import type { CloverOctSceneAssets } from './meshes';

export class CloverOctPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly bodies: THREE.Mesh[];

  constructor(
    private readonly stage: Stage,
    private readonly assets: CloverOctSceneAssets,
  ) {
    this.bodies = assets.visuals.map((v) => v.body);
  }

  axisUnder(clientX: number, clientY: number, state: CloverOctState): number | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    const hit = this.raycaster.intersectObjects(this.bodies, false)[0];
    if (!hit) return null;
    const p = this.assets.root.worldToLocal(hit.point.clone());
    return axisAt(state, hit.object.userData.piece as number, [p.x, p.y, p.z]);
  }
}
