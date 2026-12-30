/** Floating names at the ends of the axes. */

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { Model } from '../model';
import { STAGE_RADIUS } from './meshes';

/** Just outside the puzzle. */
const LABEL_RADIUS = 1.04 * STAGE_RADIUS;

export class AxisLabels {
  private readonly items: { readonly el: HTMLElement; readonly obj: CSS2DObject; readonly dir: THREE.Vector3; readonly grips: readonly number[] }[] = [];
  private readonly tmp = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();
  private all = false;
  private active: number | null = null;

  constructor(
    private readonly root: THREE.Group,
    private readonly model: Model,
  ) {
    for (const { axis, grips } of model.ends) {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = model.spec.grips[grips[0]].name;
      const obj = new CSS2DObject(el);
      const dir = new THREE.Vector3(...axis);
      obj.position.copy(dir).multiplyScalar(LABEL_RADIUS);
      obj.visible = false;
      root.add(obj);
      this.items.push({ el, obj, dir, grips });
    }
  }

  update(camera: THREE.Camera): void {
    this.camDir.copy(camera.position).normalize();
    for (const { obj, dir, grips } of this.items) {
      const facing = this.tmp.copy(dir).applyQuaternion(this.root.quaternion).dot(this.camDir);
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
