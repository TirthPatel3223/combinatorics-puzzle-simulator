/** Names that float over the turning parts, and what lies under the pointer. */
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { length, sub } from '../../puzzle/vec';
import type { Stage } from '../../render/scene';
import type { Model, State } from '../state';
import { type SceneAssets, STAGE_RADIUS } from './meshes';

export class Labels {
  private readonly items: { readonly el: HTMLElement; readonly obj: CSS2DObject; readonly grip: number; readonly group: string }[] = [];
  private all = false;
  private active: number | null = null;

  constructor(
    root: THREE.Group,
    private readonly model: Model,
  ) {
    const size = STAGE_RADIUS / model.spec.radius;
    model.spec.grips.forEach(({ name, group, label3 }, grip) => {
      if (!label3) return;
      const el = document.createElement('div');
      el.className = 'part-label';
      const obj = new CSS2DObject(el);
      obj.position.set(label3[0], label3[1], label3[2]).multiplyScalar(size);
      obj.visible = false;
      root.add(obj);
      this.items.push({ el, obj, grip, group });
      el.textContent = this.short(name);
    });
    this.show();
  }
  /** A ball is called by its number alone. */
  private readonly short = (name: string) => /^\d/.exec(name)?.[0] ?? name;

  private show(): void {
    const { grips } = this.model.spec;
    for (const { el, obj, grip, group } of this.items) {
      const g = this.active === null ? null : grips[this.active];
      const on = !!g && (this.active === grip || (g.group === group && !g.label3));
      el.textContent = on && g ? g.name : this.short(grips[grip].name);
      el.classList.toggle('is-active', on);
      obj.visible = this.all || on;
    }
  }
  setVisible(on: boolean): void {
    this.all = on;
    this.show();
  }
  setActive(grip: number | null): void {
    if (grip === this.active) return;
    this.active = grip;
    this.show();
  }
}

export class Picker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  constructor(
    private readonly stage: Stage,
    private readonly assets: SceneAssets,
  ) {}

  gripUnder(clientX: number, clientY: number, state: State): number | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    const hit = this.raycaster.intersectObjects([...this.assets.solids], false)[0];
    if (!hit) return null;
    const p = this.assets.root.worldToLocal(hit.point.clone());
    const { spec } = state.model;
    let piece = hit.object.userData.piece as number | undefined;
    if (piece === undefined) {
      if (!spec.core) return null;
      const far = spec.parts.map((_, i) => length(sub(state.center(i), [p.x, p.y, p.z])));
      piece = far.indexOf(Math.min(...far));
    }
    return state.model.gripNamed(spec.click(spec.parts[piece], state.center(piece), [p.x, p.y, p.z], (name) => state.canTurn(state.model.gripNamed(name))));
  }
}
