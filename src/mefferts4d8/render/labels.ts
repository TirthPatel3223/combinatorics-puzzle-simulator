/** Floating CSS2D labels naming the six faces and the eight tips. */

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { CORNERS, FACES, type Part } from '../geometry';

export class PartLabels {
  private readonly badges: HTMLElement[] = [];
  private readonly objects: CSS2DObject[] = [];
  private readonly dirs: THREE.Vector3[] = [];
  private readonly tmp = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();
  private all = false;
  private active = -1;

  constructor(private readonly puzzle: THREE.Group) {
    [...FACES, ...CORNERS].forEach((vertex, i) => {
      const el = document.createElement('div');
      el.className = 'part-label part-label--corner';
      el.textContent = vertex.name;
      const obj = new CSS2DObject(el);
      obj.position.set(...vertex.dir).multiplyScalar(i < 6 ? 1.35 : 1.62);
      obj.visible = false;
      puzzle.add(obj);
      this.badges.push(el);
      this.objects.push(obj);
      this.dirs.push(new THREE.Vector3(...vertex.dir));
    });
  }

  update(camera: THREE.Camera): void {
    this.camDir.copy(camera.position).normalize();
    const turn = this.puzzle.getWorldQuaternion(new THREE.Quaternion());
    this.objects.forEach((obj, i) => {
      // a name shows until its part points away from the viewer
      const facing = this.tmp.copy(this.dirs[i]).applyQuaternion(turn).dot(this.camDir);
      obj.visible = (this.all || i === this.active) && facing > -0.1;
    });
  }

  setVisible(on: boolean): void {
    this.all = on;
  }

  setActive(part: Part | null): void {
    this.active = part ? part.i + (part.tip ? 6 : 0) : -1;
    this.badges.forEach((el, i) => el.classList.toggle('is-active', i === this.active));
  }
}
