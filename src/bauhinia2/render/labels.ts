/** Floating CSS2D labels at the 20 corners. */

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { SCENE_SCALE } from '../config';
import { AXES, AXIS_NAMES } from '../geometry';

/** Just outside a corner of the dodecahedron. */
const LABEL_RADIUS = 1.36 * SCENE_SCALE;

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
      obj.position.set(a[0] * LABEL_RADIUS, a[1] * LABEL_RADIUS, a[2] * LABEL_RADIUS);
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

  /** Highlight one corner's label. */
  setActive(axis: number | null, blocked = false): void {
    this.active = axis ?? -1;
    this.badges.forEach((el, i) => {
      const on = i === this.active;
      el.classList.toggle('is-active', on);
      el.classList.toggle('is-blocked', on && blocked);
    });
  }
}
