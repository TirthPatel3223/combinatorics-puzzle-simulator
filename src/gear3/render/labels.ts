import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { FACES, FACE_NORMAL, type Face } from '../geometry';

/** Floating CSS2D face labels (U, D, F, B, L, R) positioned just outside the puzzle envelope. */
export class Gear3FaceLabels {
  private readonly objs = new Map<Face, { obj: CSS2DObject; el: HTMLDivElement; pos: THREE.Vector3 }>();
  private readonly tmp = new THREE.Vector3();
  private visible = true;

  constructor(root: THREE.Group, radius = 1.24) {
    for (const f of FACES) {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = f;
      const obj = new CSS2DObject(el);
      const n = FACE_NORMAL[f];
      const pos = new THREE.Vector3(n[0] * radius, n[1] * radius, n[2] * radius);
      obj.position.copy(pos);
      root.add(obj);
      this.objs.set(f, { obj, el, pos });
    }
  }

  setRadius(radius: number): void {
    for (const f of FACES) {
      const item = this.objs.get(f)!;
      const n = FACE_NORMAL[f];
      item.pos.set(n[0] * radius, n[1] * radius, n[2] * radius);
      item.obj.position.copy(item.pos);
    }
  }

  setVisible(on: boolean): void {
    this.visible = on;
    for (const { obj } of this.objs.values()) obj.visible = on;
  }

  setActive(face: Face | null): void {
    for (const [f, { el }] of this.objs) el.classList.toggle('is-active', f === face);
  }

  update(camera: THREE.Camera): void {
    if (!this.visible) return;
    const camPos = camera.position;
    for (const { el, obj } of this.objs.values()) {
      obj.getWorldPosition(this.tmp);
      // Dim labels on the far side of the puzzle.
      const behind = this.tmp.dot(camPos) < -0.15;
      el.classList.toggle('is-behind', behind);
    }
  }
}
