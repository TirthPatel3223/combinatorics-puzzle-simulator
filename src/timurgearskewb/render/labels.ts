import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { SCENE_SCALE } from '../config';
import { CORNERS } from '../geometry';

/** Badges just outside the eight corners, with their names in the notation. */
export class CornerLabels {
  private readonly group = new THREE.Group();
  private readonly badges: { el: HTMLElement; dir: THREE.Vector3 }[];
  private readonly tmp = new THREE.Vector3();

  constructor(private readonly root: THREE.Group) {
    root.add(this.group);
    this.badges = CORNERS.map((c) => {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = c.name;
      const obj = new CSS2DObject(el);
      obj.position.set(...c.vertex).multiplyScalar(1.12 * SCENE_SCALE);
      this.group.add(obj);
      return { el, dir: new THREE.Vector3(...c.vertex).normalize() };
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
  setActive(corner: number | null): void {
    this.badges.forEach(({ el }, i) => el.classList.toggle('is-active', i === corner));
  }
}
