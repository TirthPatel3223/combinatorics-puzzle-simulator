import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { type AxisId, EDGE_ORDER, FACE_ORDER, type FaceId } from '../config';
import { EDGES, FACES, axisNormal } from '../geometry';

const FACE_TITLES: Record<FaceId, string> = {
  U: 'Up (Green)',
  D: 'Down (Blue)',
  F: 'Front (White)',
  B: 'Back (Yellow)',
  R: 'Right (Orange)',
  L: 'Left (Red)',
};

/** Floating U / D / F / B / R / L badges outside each face center. */
export class FaceLabels {
  private readonly group = new THREE.Group();
  private readonly badges = new Map<AxisId, HTMLElement>();
  private readonly dirs = new Map<AxisId, THREE.Vector3>();
  private readonly tmp = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();

  constructor(private readonly root: THREE.Group) {
    root.add(this.group);
    const offset = 1.24;
    for (const f of FACE_ORDER) {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = f;
      el.title = FACE_TITLES[f];
      const obj = new CSS2DObject(el);
      const [x, y, z] = FACES[f].normal;
      obj.position.set(x * offset, y * offset, z * offset);
      this.group.add(obj);
      this.badges.set(f, el);
      this.dirs.set(f, new THREE.Vector3(x, y, z));
    }
    // Keep edge axis dirs ready for active highlights even when badges are face-only.
    for (const e of EDGE_ORDER) {
      const [x, y, z] = EDGES[e].normal;
      this.dirs.set(e, new THREE.Vector3(x, y, z));
    }
  }

  update(camera: THREE.Camera): void {
    if (!this.group.visible) return;
    this.camDir.copy(camera.position).normalize();
    for (const f of FACE_ORDER) {
      const el = this.badges.get(f);
      if (!el) continue;
      const facing = this.tmp
        .copy(this.dirs.get(f)!)
        .applyQuaternion(this.root.quaternion)
        .dot(this.camDir);
      el.classList.toggle('is-behind', facing < -0.2);
    }
  }

  setVisible(on: boolean): void {
    this.group.visible = on;
    for (const el of this.badges.values()) el.style.display = on ? '' : 'none';
  }

  setActive(axis: AxisId | null, blocked = false): void {
    for (const f of FACE_ORDER) {
      const el = this.badges.get(f);
      if (!el) continue;
      el.classList.toggle('is-active', f === axis);
      el.classList.toggle('is-blocked', f === axis && blocked);
    }
  }
}

export { axisNormal };
