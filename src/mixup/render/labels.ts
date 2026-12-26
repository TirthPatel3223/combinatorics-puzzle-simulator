import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { ALL_FACES, type FaceId } from '../config';
import { FACES, type SliceId } from '../geometry';
import { SCENE_HALF_EXTENT } from './pieces';

export class MixupFaceLabels {
  private readonly items = new Map<
    FaceId,
    { obj: CSS2DObject; el: HTMLDivElement; dir: THREE.Vector3 }
  >();
  private readonly group = new THREE.Group();
  private readonly tmpWorld = new THREE.Vector3();
  private readonly tmpCamDir = new THREE.Vector3();
  private visible = false;

  constructor(private readonly root: THREE.Group) {
    this.group.visible = false;
    root.add(this.group);

    for (const fid of ALL_FACES) {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = fid;
      const obj = new CSS2DObject(el);
      const [nx, ny, nz] = FACES[fid].normal;
      const r = SCENE_HALF_EXTENT * 1.24;
      obj.position.set(nx * r, ny * r, nz * r);
      this.group.add(obj);
      this.items.set(fid, { obj, el, dir: new THREE.Vector3(nx, ny, nz) });
    }
  }

  /** Distance of the labels from the centre, in half edges of the cube. */
  setReach(r: number): void {
    for (const { obj, dir } of this.items.values()) obj.position.copy(dir).multiplyScalar(r * SCENE_HALF_EXTENT);
  }

  /** Distance of the U and D labels from the middle, clear of a puzzle's tips. */
  setHeight(r: number): void {
    for (const [fid, { obj }] of this.items) if (fid === 'U' || fid === 'D') obj.position.setY((fid === 'U' ? r : -r) * SCENE_HALF_EXTENT);
  }

  setVisible(on: boolean): void {
    this.visible = on;
    this.group.visible = on;
    for (const { el } of this.items.values()) {
      el.style.display = on ? '' : 'none';
    }
  }

  setActive(slice: SliceId | null, blocked = false): void {
    const activeFace =
      slice && (ALL_FACES as readonly string[]).includes(slice) ? (slice as FaceId) : null;
    for (const [fid, { el }] of this.items) {
      el.classList.toggle('is-active', activeFace === fid && !blocked);
      el.classList.toggle('is-blocked', activeFace === fid && blocked);
      if (!this.visible) {
        el.style.display = activeFace === fid ? '' : 'none';
      }
    }
    this.group.visible = this.visible || activeFace !== null;
  }

  update(camera: THREE.Camera): void {
    if (!this.group.visible) return;
    for (const { obj, el, dir } of this.items.values()) {
      obj.getWorldPosition(this.tmpWorld);
      this.tmpCamDir.copy(camera.position).sub(this.tmpWorld).normalize();
      const worldNormal = dir.clone().transformDirection(this.root.matrixWorld);
      el.classList.toggle('is-behind', worldNormal.dot(this.tmpCamDir) < -0.15);
    }
  }

  dispose(): void {
    for (const { obj } of this.items.values()) {
      obj.element.remove();
    }
    this.group.removeFromParent();
  }
}
