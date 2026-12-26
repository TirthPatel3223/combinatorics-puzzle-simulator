/** Pointer position -> piece under it -> the part a click would turn. */

import * as THREE from 'three';
import { type Vec3, dot } from '../../puzzle/vec';
import type { Stage } from '../../render/scene';
import { type State, grip, gripAxis } from '../state';
import type { SceneAssets } from './meshes';

/**
 * The grip a click on a piece means: among the parts that hold it, one that can turn, nearest to the point. `deep`
 * prefers the inner layer where the piece is in both.
 */
export function gripAt(state: State, piece: number, point: Vec3, deep: boolean): number | null {
  const { model } = state;
  const { inside } = state.relation(piece);
  const has = (c: number) => (inside[c >> 5] & (1 << (c & 31))) !== 0;
  const all = model.axes.flatMap((x, axis) => {
    const first = x.cuts.findIndex(has);
    if (first < 0) return [];
    const isDeep = deep && model.spec.families[x.family].inner === 'deep';
    return [grip(axis, isDeep ? x.cuts.length - 1 : first)];
  });
  const list = all.length ? all : model.axes.map((_, axis) => grip(axis, 0));
  const free = list.filter((g) => state.canTurn(gripAxis(g), g & 3));
  // How far the point is from the axis, in terms of how wide that part is.
  const reach = (g: number) => dot(point, model.axes[gripAxis(g)].a);
  return (free.length ? free : list).reduce((a, b) => (reach(b) > reach(a) + 1e-9 ? b : a));
}

export class Picker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly meshes: THREE.Mesh[];

  constructor(
    private readonly stage: Stage,
    private readonly assets: SceneAssets,
  ) {
    this.meshes = [...assets.visuals, ...assets.flowers].map((v) => v.mesh);
  }

  gripUnder(clientX: number, clientY: number, state: State, deep: boolean): number | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    const hit = this.raycaster.intersectObjects(this.meshes, false)[0];
    if (!hit) return null;
    const flower = hit.object.userData.flower as number | undefined;
    // A flower turns alone if flowers are what the player turns, else with its face.
    if (flower !== undefined) return grip(flower, deep ? state.model.axes[flower].cuts.length : 0);
    const p = this.assets.root.worldToLocal(hit.point.clone());
    return gripAt(state, hit.object.userData.piece as number, [p.x, p.y, p.z], deep);
  }
}
