import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { COLOR_NAMES } from '../config';
import { MECH_FACES, MECH_FACE_ORDER, type MechFace } from '../geometry';

export function mechFaceTitle(face: MechFace): string {
  const [a, b] = MECH_FACES[face].centre;
  const thin = MECH_FACES[face].axis === 0 ? ', with thin layers' : '';
  return `${face}: ${COLOR_NAMES[a]}-${COLOR_NAMES[b]} centre${thin}`;
}

/** U / D / R / L / F / B badges out along the mechanism axes (which run between the cube's faces). */
export class MechLabels {
  private readonly group = new THREE.Group();
  private readonly badges = new Map<MechFace, HTMLElement>();
  private readonly camDir = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();

  constructor(private readonly root: THREE.Group) {
    root.add(this.group);
    for (const f of MECH_FACE_ORDER) {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = f;
      el.title = mechFaceTitle(f);
      const obj = new CSS2DObject(el);
      // An axis leaves the cube 1.5 units from the centre; sit just beyond that.
      obj.position.set(...MECH_FACES[f].dir).multiplyScalar(1.78);
      this.group.add(obj);
      this.badges.set(f, el);
    }
  }

  update(camera: THREE.Camera): void {
    if (!this.group.visible) return;
    this.camDir.copy(camera.position).normalize();
    for (const [f, el] of this.badges) {
      const facing = this.tmp.set(...MECH_FACES[f].dir).applyQuaternion(this.root.quaternion).dot(this.camDir);
      el.classList.toggle('is-behind', facing < -0.2);
    }
  }

  setVisible(on: boolean): void {
    this.group.visible = on;
    for (const el of this.badges.values()) el.style.display = on ? '' : 'none';
  }

  setActive(face: MechFace | null, blocked = false): void {
    for (const [f, el] of this.badges) {
      el.classList.toggle('is-active', f === face);
      el.classList.toggle('is-blocked', f === face && blocked);
    }
  }
}
