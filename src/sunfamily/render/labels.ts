/** Floating CSS2D labels naming the twelve faces. */

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { FaceGeometry } from '../geometry';

export class FaceLabels {
  private readonly badges: HTMLElement[] = [];
  private readonly objects: CSS2DObject[] = [];
  private readonly dirs: THREE.Vector3[] = [];
  private readonly tmp = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();
  private all = false;
  private active = -1;

  constructor(
    private readonly puzzle: THREE.Group,
    faces: readonly FaceGeometry[],
  ) {
    faces.forEach((f) => {
      const el = document.createElement('div');
      el.className = 'part-label part-label--corner';
      el.textContent = f.name;
      const obj = new CSS2DObject(el);
      obj.position.set(...(f.normal as [number, number, number])).multiplyScalar(1.12 * f.distance);
      obj.visible = false;
      puzzle.add(obj);
      this.badges.push(el);
      this.objects.push(obj);
      this.dirs.push(new THREE.Vector3(...(f.normal as [number, number, number])));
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

  setActive(face: number | null): void {
    this.active = face ?? -1;
    this.badges.forEach((el, i) => el.classList.toggle('is-active', i === this.active));
  }
}
