/** Floating CSS2D labels: the six faces and eight corners, to show what a click will turn. */

import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { CORNERS, FACES, FACE_NORMAL } from '../geometry';

interface Badge {
  readonly el: HTMLElement;
  readonly obj: CSS2DObject;
  readonly dir: THREE.Vector3;
  readonly turn: string;
}

export class TurnLabels {
  private readonly badges: Badge[] = [];
  private readonly tmp = new THREE.Vector3();
  private readonly camDir = new THREE.Vector3();
  private all = false;
  private active: string | null = null;

  constructor(private readonly root: THREE.Group) {
    const add = (text: string, turn: string, dir: [number, number, number], at: number) => {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = text;
      const obj = new CSS2DObject(el);
      obj.position.set(dir[0] * at, dir[1] * at, dir[2] * at);
      obj.visible = false;
      root.add(obj);
      this.badges.push({ el, obj, dir: new THREE.Vector3(...dir), turn });
    };
    for (const f of FACES) add(f, f, [...FACE_NORMAL[f]], 1.12);
    for (const c of CORNERS) add(c.name, c.turn, [...c.sign], 1.1);
  }

  update(camera: THREE.Camera): void {
    this.camDir.copy(camera.position).normalize();
    for (const b of this.badges) {
      const facing = this.tmp.copy(b.dir).applyQuaternion(this.root.quaternion).dot(this.camDir);
      b.obj.visible = (this.all || b.turn === this.active) && facing > 0.2;
    }
  }

  setVisible(on: boolean): void {
    this.all = on;
  }

  /** Highlight the label of the turn under the pointer (a slice highlights the face it follows). */
  setActive(turn: string | null, blocked = false): void {
    this.active = turn;
    for (const b of this.badges) {
      const on = b.turn === turn;
      b.el.classList.toggle('is-active', on);
      b.el.classList.toggle('is-blocked', on && blocked);
    }
  }
}
