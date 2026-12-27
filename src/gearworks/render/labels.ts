import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { Machine } from '../machine';

/** Badges on the turning axes, with their names in the notation. */
export class AxisLabels {
  private readonly group = new THREE.Group();
  private readonly badges: { name: string; el: HTMLElement; dir: THREE.Vector3 }[];
  private readonly tmp = new THREE.Vector3();

  constructor(private readonly root: THREE.Group, labels: Machine['labels'], out: number) {
    root.add(this.group);
    this.badges = labels.map(({ name, at }) => {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = name;
      const obj = new CSS2DObject(el);
      obj.position.set(at[0], at[1], at[2]).multiplyScalar(out);
      this.group.add(obj);
      return { name, el, dir: new THREE.Vector3(...at).normalize() };
    });
  }
  update(camera: THREE.Camera): void {
    if (!this.group.visible) return;
    const eye = camera.position.clone().normalize();
    for (const { el, dir } of this.badges) el.classList.toggle('is-behind', this.tmp.copy(dir).applyQuaternion(this.root.quaternion).dot(eye) < -0.05);
  }
  setVisible(on: boolean): void {
    this.group.visible = on;
    for (const { el } of this.badges) el.style.display = on ? '' : 'none';
  }
  setActive(name: string | null): void {
    for (const b of this.badges) b.el.classList.toggle('is-active', b.name === name);
  }
}
