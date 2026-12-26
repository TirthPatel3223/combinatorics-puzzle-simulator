/** Floating CSS2D labels at the 20 corners. */

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { AXES, AXIS_NAMES } from '../geometry';

/** Just outside a corner of the dodecahedron. */
const LABEL_RADIUS = 1.36;

export class AxisLabels {
  private readonly badges: HTMLElement[] = [];
  private readonly objects: CSS2DObject[] = [];
  private readonly dirs: THREE.Vector3[] = [];
  private readonly tmp = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private all = false;
  private active = -1;

  constructor(private readonly root: THREE.Group) {
    AXES.forEach((a, i) => {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = AXIS_NAMES[i];
      const obj = new CSS2DObject(el);
      obj.position.set(a[0] * LABEL_RADIUS, a[1] * LABEL_RADIUS, a[2] * LABEL_RADIUS);
      obj.visible = false;
      root.add(obj);
      this.badges.push(el);
      this.objects.push(obj);
      this.dirs.push(new THREE.Vector3(...a));
    });
  }

  update(camera: THREE.Camera): void {
    this.camDir.copy(camera.position).normalize();
    this.root.getWorldQuaternion(this.turn);
    this.objects.forEach((obj, i) => {
      const facing = this.tmp.copy(this.dirs[i]).applyQuaternion(this.turn).dot(this.camDir);
      obj.visible = (this.all || i === this.active) && facing > 0.2;
    });
  }

  setVisible(on: boolean): void {
    this.all = on;
  }

  /** Highlight one corner's label. */
  setActive(axis: number | null): void {
    this.active = axis ?? -1;
    this.badges.forEach((el, i) => {
      el.classList.toggle('is-active', i === this.active);
    });
  }
}
