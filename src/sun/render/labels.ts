import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { FACE_ORDER, type FaceId } from '../config';
import { FACES } from '../geometry';

const FACE_TITLES: Record<FaceId, string> = {
  U: 'Up (White)',
  D: 'Down (Yellow)',
  F: 'Front (Green)',
  B: 'Back (Blue)',
  R: 'Right (Red)',
  L: 'Left (Orange)',
};

/** U / D / F / B / R / L badges outside each face center. */
export class FaceLabels {
  private readonly group = new THREE.Group();
  private readonly badges = new Map<FaceId, HTMLElement>();
  private readonly dirs = new Map<FaceId, THREE.Vector3>();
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
  }

  update(camera: THREE.Camera): void {
    if (!this.group.visible) return;
    this.camDir.copy(camera.position).normalize();
    for (const [f, el] of this.badges) {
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

  setActive(face: FaceId | null, blocked = false): void {
    for (const [f, el] of this.badges) {
      el.classList.toggle('is-active', f === face);
      el.classList.toggle('is-blocked', f === face && blocked);
    }
  }
}
