import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { type Vec3 } from '../../puzzle/vec';
import { type FaceId, FACE_ORDER, type TurnAxisId } from '../config';
import { FACE_NORMALS } from '../pieces';

const FACE_TITLES: Record<FaceId, string> = {
  U: 'Up (Blue)',
  D: 'Down (Green)',
  F: 'Front (White)',
  B: 'Back (Yellow)',
  R: 'Right (Red)',
  L: 'Left (Orange)',
};

/** Face badges centred on the offset turning axes above each cube face. */
export class FaceLabels {
  private readonly group = new THREE.Group();
  private readonly badges = new Map<FaceId, HTMLElement>();
  private readonly dirs = new Map<FaceId, THREE.Vector3>();
  private readonly tmp = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();

  constructor(private readonly root: THREE.Group, coreCenter: Vec3) {
    root.add(this.group);
    const dist = 1.2;
    for (const f of FACE_ORDER) {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = f;
      el.title = FACE_TITLES[f];
      const obj = new CSS2DObject(el);
      const n = FACE_NORMALS[f];
      obj.position.set(
        n[0] !== 0 ? n[0] * dist : coreCenter[0],
        n[1] !== 0 ? n[1] * dist : coreCenter[1],
        n[2] !== 0 ? n[2] * dist : coreCenter[2],
      );
      this.group.add(obj);
      this.badges.set(f, el);
      this.dirs.set(f, new THREE.Vector3(n[0], n[1], n[2]));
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

  setActive(axis: TurnAxisId | null, blocked = false): void {
    for (const [f, el] of this.badges) {
      el.classList.toggle('is-active', f === axis);
      el.classList.toggle('is-blocked', f === axis && blocked);
    }
  }
}
