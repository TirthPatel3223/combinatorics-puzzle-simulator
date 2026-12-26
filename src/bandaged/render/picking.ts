/** Pointer position -> piece under it -> the turn a click would make. */

import * as THREE from 'three';
import { type Vec3, dot, sub } from '../../puzzle/vec';
import type { Stage } from '../../render/scene';
import { type State, move } from '../state';
import type { SceneAssets } from './meshes';

/**
 * The turn a click on a piece means: of the parts that hold it, one that is free, of the highest rank, whose axis is
 * nearest to the point. A piece in no part stands for the part across from it. With `own` the piece turns by itself.
 */
export function gripAt(state: State, piece: number, point: Vec3, own = false): number {
  const { spec } = state.model;
  const { grips } = spec;
  const { kind, parts } = state.model.pieces[piece];
  const share = (g: number) => {
    const grip = grips[g];
    let m = state.at[piece];
    if (grip.frame !== undefined) m = state.model.motions.mul(state.model.motions.inv(state.at[grip.frame]), m);
    const motion = state.model.motions.get(m);
    const hull = (parts?.find((q) => q.body === grip.body)?.hull ?? state.model.hulls[piece]).map((p) => move(motion, p));
    return hull.filter((q) => grip.region.every(([n, d]) => dot(n, q) > d - 1e-3)).length / hull.length;
  };
  const all = [...grips.keys()].filter((g) => grips[g].body === undefined || parts?.some((q) => q.body === grips[g].body));
  // A piece that only some parts turn (half a button, a cubie on a shoulder) means those.
  const mine = all.filter((g) => grips[g].only === kind);
  const ids = mine.length && (spec.spins !== 'Pieces' || own) ? mine : all.filter((g) => grips[g].only === undefined && !!grips[g].quiet === own);
  const free = state.free();
  const held = ids.filter((g) => share(g) > 0.4);
  const open = (list: readonly number[]) => list.filter((g) => free.has(g));
  const list = [open(held), held, open(ids), ids].find((l) => l.length)!;
  const worth = (g: number) => {
    const { rank = 0, axis, centre = [0, 0, 0], frame } = grips[g];
    const at = frame === undefined ? sub(point, centre) : sub(move(state.model.motions.get(state.model.motions.inv(state.at[frame])), point), centre);
    return rank * 100 + (dot(at, axis) / Math.hypot(...axis)) * (held.includes(g) ? 1 : -1);
  };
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

  gripUnder(clientX: number, clientY: number, state: State, own: boolean): number | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    const hit = this.raycaster.intersectObjects(this.meshes, false)[0];
    if (!hit) return null;
    const p = this.assets.root.worldToLocal(hit.point.clone());
    return gripAt(state, hit.object.userData.piece as number, [p.x, p.y, p.z], own);
  }
}
