import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EDGES, EDGE_NAMES } from '../geometry';

/** UF / UR / ... badges just outside the six cube faces (= the six edges), to teach the notation. */
export class EdgeLabels {
  private readonly group = new THREE.Group();
  private readonly badges: HTMLElement[] = [];
  private readonly dirs: THREE.Vector3[] = [];
  private readonly tmp = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();

  constructor(private readonly root: THREE.Group) {
    root.add(this.group);
    EDGES.forEach((e, i) => {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = EDGE_NAMES[i];
      const obj = new CSS2DObject(el);
      obj.position.set(e.mid[0] * 1.55, e.mid[1] * 1.55, e.mid[2] * 1.55);
      this.group.add(obj);
      this.badges.push(el);
      this.dirs.push(new THREE.Vector3(...e.mid).normalize());
    });
  }

  /** Dim badges on the far side (CSS labels are never occluded). */
  update(camera: THREE.Camera): void {
    if (!this.group.visible) return;
    this.camDir.copy(camera.position).normalize();
    this.badges.forEach((el, i) => {
      const facing = this.tmp.copy(this.dirs[i]).applyQuaternion(this.root.quaternion).dot(this.camDir);
      el.classList.toggle('is-behind', facing < -0.2);
    });
  }

  setVisible(on: boolean): void {
    this.group.visible = on;
    for (const el of this.badges) el.style.display = on ? '' : 'none';
  }

  setActive(edge: number | null, blocked = false): void {
    this.badges.forEach((el, i) => {
      el.classList.toggle('is-active', i === edge);
      el.classList.toggle('is-blocked', i === edge && blocked);
    });
  }
}
