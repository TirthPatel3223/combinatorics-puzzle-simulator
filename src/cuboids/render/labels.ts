import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { FACES, FACE_NORMAL, type FaceId } from '../geometry';
import { type CuboidModel, drawnBox } from '../model';

/**
 * Floating face badges (U, D, R, L, F, B) positioned cleanly outside the active cuboid's faces
 * (automatically adapting to flat floppies, tall 3×3×9 towers, and wide 3×5×7 Extended bricks!).
 */
export class CuboidFaceLabels {
  private readonly items = new Map<FaceId, { obj: CSS2DObject; el: HTMLDivElement; dir: THREE.Vector3 }>();
  private readonly tmpWorld = new THREE.Vector3();
  private readonly tmpCamDir = new THREE.Vector3();
  private visible = false;

  constructor(private readonly root: THREE.Group, model: CuboidModel) {
    this.rebuild(model);
  }

  rebuild(model: CuboidModel): void {
    for (const { obj } of this.items.values()) this.root.remove(obj);
    this.items.clear();

    const s = model.halfUnitScale;
    const [x0, x1, y0, y1, z0, z1] = drawnBox(model, model.bounds);
    const pad = 0.28;
    const cx = ((x0 + x1) * 0.5) * s;
    const cy = ((y0 + y1) * 0.5) * s;
    const cz = ((z0 + z1) * 0.5) * s;

    const anchor: Record<FaceId, [number, number, number]> = {
      U: [cx, y1 * s + pad, cz],
      D: [cx, y0 * s - pad, cz],
      R: [x1 * s + pad, cy, cz],
      L: [x0 * s - pad, cy, cz],
      F: [cx, cy, z1 * s + pad],
      B: [cx, cy, z0 * s - pad],
    };

    for (const face of FACES) {
      // Skip labels on single-layer uncut axes (e.g. U/D on 1×N×M floppies, R/L/F/B on 1×1×N ideal cubes).
      if ((face === 'U' || face === 'D') && model.cuts.Y.length === 0) continue;
      if ((face === 'R' || face === 'L') && model.cuts.X.length === 0) continue;
      if ((face === 'F' || face === 'B') && model.cuts.Z.length === 0) continue;

      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = face;
      const obj = new CSS2DObject(el);
      const [ax, ay, az] = anchor[face];
      obj.position.set(ax, ay, az);
      obj.visible = this.visible;
      this.root.add(obj);

      const n = FACE_NORMAL[face];
      this.items.set(face, { obj, el, dir: new THREE.Vector3(n[0], n[1], n[2]) });
    }
  }

  setVisible(on: boolean): void {
    this.visible = on;
    for (const { obj } of this.items.values()) obj.visible = on;
  }

  setActive(face: FaceId | null, blocked = false): void {
    for (const [f, { el }] of this.items) {
      const hit = f === face;
      el.classList.toggle('is-active', hit && !blocked);
      el.classList.toggle('is-blocked', hit && blocked);
    }
  }

  update(camera: THREE.Camera): void {
    if (!this.visible) return;
    for (const { obj, el, dir } of this.items.values()) {
      obj.getWorldPosition(this.tmpWorld);
      this.tmpCamDir.copy(camera.position).sub(this.tmpWorld).normalize();
      const worldNormal = dir.clone().transformDirection(this.root.matrixWorld);
      el.classList.toggle('is-behind', worldNormal.dot(this.tmpCamDir) < -0.15);
    }
  }
}
