import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { VIEW_RADIUS } from '../config';
import { CORNERS, CORNER_AXIS, type CornerId } from '../geometry';

/** Badges just outside the six corners, with their names in the notation. */
export class GearOctaLabels {
  private readonly group = new THREE.Group();
  private readonly badges = new Map<CornerId, { el: HTMLElement; dir: THREE.Vector3 }>();
  private readonly tmp = new THREE.Vector3();

  constructor(private readonly root: THREE.Group) {
    root.add(this.group);
    for (const c of CORNERS) {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = c;
      const obj = new CSS2DObject(el);
      const dir = new THREE.Vector3(...CORNER_AXIS[c]);
      obj.position.copy(dir).multiplyScalar(VIEW_RADIUS * 1.06);
      this.group.add(obj);
      this.badges.set(c, { el, dir });
    }
  }
  update(camera: THREE.Camera): void {
    if (!this.group.visible) return;
    const eye = camera.position.clone().normalize();
    for (const { el, dir } of this.badges.values()) {
      el.classList.toggle('is-behind', this.tmp.copy(dir).applyQuaternion(this.root.quaternion).dot(eye) < 0.05);
    }
  }
  setVisible(on: boolean): void {
    this.group.visible = on;
    for (const { el } of this.badges.values()) el.style.display = on ? '' : 'none';
  }
  setActive(c: CornerId | null): void {
    for (const [k, { el }] of this.badges) el.classList.toggle('is-active', k === c);
  }
}
