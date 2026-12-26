import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { HEX_DISTANCE } from '../config';
import { HEXAGONS, TURNS } from '../geometry';

/** Floating badges naming the 20 turning parts. Only the hovered one shows unless all are switched on. */
export class PartLabels {
  private readonly badges: HTMLElement[] = [];
  private readonly objects: CSS2DObject[] = [];
  private readonly dirs = HEXAGONS.map((n) => new THREE.Vector3(...n));
  private readonly tmp = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private all = false;
  private active = -1;

  constructor(private readonly puzzle: THREE.Group) {
    TURNS.forEach((name, i) => {
      const el = document.createElement('div');
      el.className = 'part-label part-label--corner';
      el.textContent = name;
      const obj = new CSS2DObject(el);
      obj.position.copy(this.dirs[i]).multiplyScalar(HEX_DISTANCE * 1.1);
      obj.visible = false;
      puzzle.add(obj);
      this.badges.push(el);
      this.objects.push(obj);
    });
  }

  update(camera: THREE.Camera): void {
    this.camDir.copy(camera.position).normalize();
    this.puzzle.getWorldQuaternion(this.turn);
    this.objects.forEach((obj, i) => {
      const facing = this.tmp.copy(this.dirs[i]).applyQuaternion(this.turn).dot(this.camDir);
      obj.visible = (this.all || i === this.active) && facing > 0.05;
    });
  }

  setVisible(on: boolean): void {
    this.all = on;
  }

  setActive(part: number | null, blocked = false): void {
    this.active = part ?? -1;
    this.badges.forEach((el, i) => {
      el.classList.toggle('is-active', i === this.active);
      el.classList.toggle('is-blocked', i === this.active && blocked);
    });
  }
}
