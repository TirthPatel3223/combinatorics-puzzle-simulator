import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { Vec3 } from '../../puzzle/vec';
import { CUBIE_UNIT } from '../config';
import { FACE_NORMAL, FACES, type FaceId } from '../geometry';
import { MOVE_SPECS, type MoveToken } from '../moves';

interface Badge {
  readonly face: FaceId;
  readonly el: HTMLElement;
  readonly obj: CSS2DObject;
  readonly dir: Vec3;
}

/**
 * Floating U, D, R, L, F, B face badges placed just outside the 4×4×5 cuboid.
 * The U badge sits above the 5th cap layer (+Y) and highlights in red whenever U is bandaged.
 */
export class FaceLabels {
  private readonly group = new THREE.Group();
  private readonly badges = new Map<FaceId, Badge>();
  private readonly tmp = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();

  constructor(private readonly root: THREE.Group) {
    root.add(this.group);
    for (const face of FACES) {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = face;
      const dir = FACE_NORMAL[face];
      const obj = new CSS2DObject(el);
      const dist = face === 'U' ? CUBIE_UNIT * 3.85 : CUBIE_UNIT * 3.1;
      obj.position.set(dir[0] * dist, dir[1] * dist, dir[2] * dist);
      this.group.add(obj);
      this.badges.set(face, { face, el, obj, dir });
    }
  }

  update(camera: THREE.Camera): void {
    if (!this.group.visible) return;
    this.camDir.copy(camera.position).normalize();
    for (const { el, dir } of this.badges.values()) {
      const facing = this.tmp.set(...dir).applyQuaternion(this.root.quaternion).dot(this.camDir);
      el.classList.toggle('is-behind', facing < -0.2);
    }
  }

  setVisible(on: boolean): void {
    this.group.visible = on;
    for (const { el } of this.badges.values()) el.style.display = on ? '' : 'none';
  }

  setActive(token: MoveToken | null, blocked = false): void {
    const activeFace = token ? MOVE_SPECS[token].face : null;
    for (const [f, { el }] of this.badges) {
      el.classList.toggle('is-active', f === activeFace && !blocked);
      el.classList.toggle('is-blocked', f === activeFace && blocked);
    }
  }
}
