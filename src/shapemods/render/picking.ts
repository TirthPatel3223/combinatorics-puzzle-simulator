/** Pointer position -> piece under it -> the turn a click would make. */

import * as THREE from 'three';
import { type Vec3, dot, mat3Vec } from '../../puzzle/vec';
import type { Stage } from '../../render/scene';
import type { State } from '../state';
import { gap } from '../surface';
import type { SceneAssets } from './meshes';

/**
 * The turn a click on a piece means: of the parts that hold it, one that is free, of the highest rank, whose axis is
 * nearest to the point. A piece in no part stands for the part across from it.
 */
export function gripAt(state: State, piece: number, point: Vec3): number {
  const { grips } = state.model.spec;
  const m = state.matrix(piece);
  const hull = state.model.pieces[piece].hull.map((p) => mat3Vec(m, p));
  const share = (g: number) => hull.filter((q) => grips[g].region.every(([s, side]) => gap(s, q) * side > 0)).length / hull.length;
  const ids = [...grips.keys()];
  const free = new Set(ids.filter((g) => state.canTurn(g)));
  const held = ids.filter((g) => share(g) > 0.4);
  const plain = (list: readonly number[]) => list.filter((g) => !grips[g].odd);
  const open = (list: readonly number[]) => list.filter((g) => free.has(g));
  // Free turns first; then the odd turns that line things up; then whatever holds the piece, to say that it is blocked.
  const list = [open(plain(held)), open(held), open(ids).filter((g) => grips[g].odd), held, open(plain(ids)), ids].find((l) => l.length)!;
  const worth = (g: number) => (grips[g].rank ?? 0) * 10 + dot(point, grips[g].axis) * (held.includes(g) ? 1 : -1);
  return list.reduce((a, b) => (worth(b) > worth(a) + 1e-9 ? b : a));
}

export class Picker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly meshes: THREE.Mesh[];

  constructor(
    private readonly stage: Stage,
    private readonly assets: SceneAssets,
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
    const p = this.assets.root.worldToLocal(hit.point.clone());
    return gripAt(state, hit.object.userData.piece as number, [p.x, p.y, p.z]);
  }
}
