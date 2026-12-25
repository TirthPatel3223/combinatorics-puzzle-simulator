import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { dot } from '../../puzzle/vec';
import { VIEW_RADIUS } from '../config';
import type { TetraModel } from '../pieces';

/** Badges just outside every part that turns, with its name in the notation. */
export class TetraLabels {
  private readonly group = new THREE.Group();
  private readonly badges = new Map<string, { el: HTMLElement; dir: THREE.Vector3 }>();
  private readonly tmp = new THREE.Vector3();

  constructor(private readonly root: THREE.Group, model: TetraModel) {
    root.add(this.group);
    for (const g of model.grips) {
      // Slices, discs, tips and far layers share the place of a part that has its badge already.
      if (g.hi !== null || /[a-z]$/.test(g.id) || /^\d/.test(g.id)) continue;
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = g.id;
      const obj = new CSS2DObject(el);
      const dir = new THREE.Vector3(...g.normal);
      const reach = Math.max(...model.pieces.flatMap((p) => p.points.map((v) => dot(v, g.normal))));
      obj.position.copy(dir).multiplyScalar(Math.max(reach, VIEW_RADIUS * 0.6) + 0.12);
      this.group.add(obj);
      this.badges.set(g.id, { el, dir });
    }
  }

  update(camera: THREE.Camera): void {
    if (!this.group.visible) return;
    const eye = camera.position.clone().normalize();
    for (const { el, dir } of this.badges.values()) {
      el.classList.toggle('is-behind', this.tmp.copy(dir).applyQuaternion(this.root.quaternion).dot(eye) < 0.05);
    }
  }

  setVisible(on: boolean): void {
    this.group.visible = on;
    for (const { el } of this.badges.values()) el.style.display = on ? '' : 'none';
  }

  setActive(id: string | null, blocked = false): void {
    for (const [k, { el }] of this.badges) {
      el.classList.toggle('is-active', k === id);
      el.classList.toggle('is-blocked', k === id && blocked);
    }
  }
}
