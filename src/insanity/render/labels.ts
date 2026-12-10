import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { AXIS_ORDER, type AxisFaceId } from '../config';
import { AXIS_NORMALS } from '../geometry';

const AXIS_TITLES: Record<AxisFaceId, string> = {
  F: 'Front axis (White)',
  B: 'Back axis (Yellow)',
  U: 'Up axis (Orange)',
  D: 'Down axis (Red)',
  R: 'Right axis (Blue)',
  L: 'Left axis (Green)',
};

/** L / U / F / B / D / R badges positioned outside each tilted turn axis pole. */
export class AxisLabels {
  private readonly group = new THREE.Group();
  private readonly badges = new Map<AxisFaceId, HTMLElement>();
  private readonly dirs = new Map<AxisFaceId, THREE.Vector3>();
  private readonly tmp = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();

  constructor(private readonly root: THREE.Group) {
    root.add(this.group);
    const offset = 1.24;
    for (const ax of AXIS_ORDER) {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = ax;
      el.title = AXIS_TITLES[ax];
      const obj = new CSS2DObject(el);
      const [x, y, z] = AXIS_NORMALS[ax];
      obj.position.set(x * offset, y * offset, z * offset);
      this.group.add(obj);
      this.badges.set(ax, el);
      this.dirs.set(ax, new THREE.Vector3(x, y, z));
    }
  }

  update(camera: THREE.Camera): void {
    if (!this.group.visible) return;
    this.camDir.copy(camera.position).normalize();
    for (const [ax, el] of this.badges) {
      const facing = this.tmp
        .copy(this.dirs.get(ax)!)
        .applyQuaternion(this.root.quaternion)
        .dot(this.camDir);
      el.classList.toggle('is-behind', facing < -0.2);
    }
  }

  setVisible(on: boolean): void {
    this.group.visible = on;
    for (const el of this.badges.values()) el.style.display = on ? '' : 'none';
  }

  setActive(axis: AxisFaceId | null, blocked = false): void {
    for (const [ax, el] of this.badges) {
      el.classList.toggle('is-active', ax === axis);
      el.classList.toggle('is-blocked', ax === axis && blocked);
    }
  }
}
