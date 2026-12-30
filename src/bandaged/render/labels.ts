/** Floating names at the ends of the axes. */

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { Vec3 } from '../../puzzle/vec';
import type { Model } from '../model';
import { type SceneAssets, STAGE_RADIUS } from './meshes';

/** Just outside the puzzle. */
const LABEL_RADIUS = 1.04 * STAGE_RADIUS;

export class AxisLabels {
  private readonly items: { readonly el: HTMLElement; readonly obj: CSS2DObject; readonly dir: THREE.Vector3; readonly grips: readonly number[]; readonly frame?: number; readonly at?: THREE.Vector3 }[] = [];
  private readonly tmp = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();
  private all = false;
  private active: number | null = null;

  constructor(
    private readonly root: THREE.Group,
    private readonly model: Model,
  ) {
    for (const { axis, grips, frame, at } of model.ends) this.add(axis, grips, frame, at);
  }

  private add(axis: Vec3, grips: readonly number[], frame?: number, at?: Vec3): void {
    {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = this.model.spec.grips[grips[0]].name;
      const obj = new CSS2DObject(el);
      const dir = new THREE.Vector3(...axis);
      obj.position.copy(dir).multiplyScalar(LABEL_RADIUS);
      obj.visible = false;
      this.root.add(obj);
      this.items.push({ el, obj, dir, grips, frame, at: at && new THREE.Vector3(...at) });
    }
  }

  update(camera: THREE.Camera, assets?: SceneAssets | null): void {
    this.camDir.copy(camera.position).normalize();
    for (const { obj, dir, grips, frame, at } of this.items) {
      this.tmp.copy(dir);
      if (frame !== undefined && at && assets) {
        // It rides along with the piece its axis is fixed to.
        const { mesh } = assets.visuals[frame];
        this.tmp.applyQuaternion(mesh.quaternion);
        obj.position.copy(at).applyQuaternion(mesh.quaternion).add(mesh.position).multiplyScalar(assets.root.scale.x).add(assets.root.position);
      }
      const facing = this.tmp.applyQuaternion(this.root.quaternion).dot(this.camDir);
      const on = this.active !== null && grips.includes(this.active);
      obj.visible = (this.all && facing > 0.2) || (on && facing > -0.05);
    }
  }

  setVisible(on: boolean): void {
    this.all = on;
  }

  /** Highlight the label of one grip. */
  setActive(grip: number | null, blocked = false): void {
    this.active = grip;
    for (const { el, grips } of this.items) {
      const on = grip !== null && grips.includes(grip);
      const text = this.model.spec.grips[on ? grip : grips[0]].name;
      if (el.textContent !== text) el.textContent = text;
      el.classList.toggle('is-active', on);
      el.classList.toggle('is-blocked', on && blocked);
    }
  }
}
