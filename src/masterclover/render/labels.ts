/** Floating CSS2D labels showing where the 12 turning edge axes emerge from the cube. */

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { AXES, AXIS_NAMES } from '../geometry';

export class AxisLabels {
  private readonly badges: HTMLElement[] = [];
  private readonly objects: CSS2DObject[] = [];
  private readonly dirs: THREE.Vector3[] = [];
  private readonly tmp = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();
  private all = false;
  private active = -1;

  constructor(root: THREE.Group) {
    AXES.forEach((a, i) => {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = AXIS_NAMES[i];
      const obj = new CSS2DObject(el);
      const k = 1.09 / Math.max(Math.abs(a[0]), Math.abs(a[1]), Math.abs(a[2]));
      obj.position.set(a[0] * k, a[1] * k, a[2] * k);
      obj.visible = false;
      root.add(obj);
      this.badges.push(el);
      this.objects.push(obj);
      this.dirs.push(new THREE.Vector3(...a));
    });
    this.rootWorld = root;
  }

  private readonly rootWorld: THREE.Group;

  update(camera: THREE.Camera): void {
    this.camDir.copy(camera.position).normalize();
    this.objects.forEach((obj, i) => {
      const facing = this.tmp.copy(this.dirs[i]).applyQuaternion(this.rootWorld.quaternion).dot(this.camDir);
      obj.visible = (this.all || i === this.active) && facing > 0.2;
    });
  }

  setVisible(on: boolean): void {
    this.all = on;
  }

  /** Highlight one edge's label, with the text of the layer being turned. */
  setActive(axis: number | null, blocked = false, wide = false): void {
    this.active = axis ?? -1;
    this.badges.forEach((el, i) => {
      const on = i === this.active;
      const text = on && wide ? `${AXIS_NAMES[i]}w` : AXIS_NAMES[i];
      if (el.textContent !== text) el.textContent = text;
      el.classList.toggle('is-active', on);
      el.classList.toggle('is-blocked', on && blocked);
    });
  }
}
