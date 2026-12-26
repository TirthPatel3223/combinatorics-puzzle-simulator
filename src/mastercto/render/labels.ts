/** Floating CSS2D labels naming the six corners (vertices). */

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { VERTICES } from '../geometry';

export class CornerLabels {
  private readonly badges: HTMLElement[] = [];
  private readonly objects: CSS2DObject[] = [];
  private readonly dirs: THREE.Vector3[] = [];
  private readonly tmp = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();
  private all = false;
  private active = -1;

  constructor(private readonly puzzle: THREE.Group) {
    VERTICES.forEach((v) => {
      const el = document.createElement('div');
      el.className = 'part-label part-label--corner';
      el.textContent = v.name;
      const obj = new CSS2DObject(el);
      obj.position.set(...v.dir).multiplyScalar(1.98);
      obj.visible = false;
      puzzle.add(obj);
      this.badges.push(el);
      this.objects.push(obj);
      this.dirs.push(new THREE.Vector3(...v.dir));
    });
  }

  update(camera: THREE.Camera): void {
    this.camDir.copy(camera.position).normalize();
    const turn = this.puzzle.getWorldQuaternion(new THREE.Quaternion());
    this.objects.forEach((obj, i) => {
      const facing = this.tmp.copy(this.dirs[i]).applyQuaternion(turn).dot(this.camDir);
      obj.visible = (this.all || i === this.active) && facing > 0.05;
    });
  }

  setVisible(on: boolean): void {
    this.all = on;
  }

  setActive(v: number | null): void {
    this.active = v ?? -1;
    this.badges.forEach((el, i) => el.classList.toggle('is-active', i === this.active));
  }
}
