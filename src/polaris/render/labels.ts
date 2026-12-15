import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { CORNERS, type CornerName, type TurnName, isSkewbTurn } from '../geometry';

/**
 * Corner / Skewb axis badges (`UFR` / `ufr`, ...) outside each corner of the Polaris Cube.
 * Shows lowercase in Corner 60° mode and uppercase in Skewb 120° mode.
 */
export class PolarisTurnLabels {
  private readonly group = new THREE.Group();
  private readonly badges = new Map<CornerName, HTMLElement>();
  private readonly dirs = new Map<CornerName, THREE.Vector3>();
  private readonly tmp = new THREE.Vector3();
  private readonly worldQuat = new THREE.Quaternion();
  private readonly camDir = new THREE.Vector3();

  constructor(private readonly puzzleGroup: THREE.Group) {
    puzzleGroup.add(this.group);
    for (const c of CORNERS) {
      const el = document.createElement('div');
      el.className = 'part-label part-label--corner';
      el.textContent = c.name;
      el.title = `${c.twistName} (corner 60°) / ${c.name} (Skewb 120°)`;
      const obj = new CSS2DObject(el);
      const [x, y, z] = c.sign;
      obj.position.set(x * 1.18, y * 1.18, z * 1.18);
      this.group.add(obj);
      this.badges.set(c.name, el);
      this.dirs.set(c.name, new THREE.Vector3(...c.axis));
    }
  }

  update(camera: THREE.Camera): void {
    if (!this.group.visible) return;
    this.camDir.copy(camera.position).normalize();
    this.puzzleGroup.getWorldQuaternion(this.worldQuat);
    for (const [name, el] of this.badges) {
      const facing = this.tmp.copy(this.dirs.get(name)!).applyQuaternion(this.worldQuat).dot(this.camDir);
      el.classList.toggle('is-behind', facing < -0.18);
    }
  }

  setVisible(on: boolean): void {
    this.group.visible = on;
    for (const el of this.badges.values()) el.style.display = on ? '' : 'none';
  }

  setModeCase(mode: 'auto' | 'corner' | 'skewb'): void {
    for (const c of CORNERS) {
      const el = this.badges.get(c.name)!;
      el.textContent = mode === 'corner' ? c.twistName : c.name;
    }
  }

  setActive(turn: TurnName | null, blocked = false): void {
    const activeCorner = turn ? (turn.toUpperCase() as CornerName) : null;
    for (const c of CORNERS) {
      const el = this.badges.get(c.name)!;
      const isAct = c.name === activeCorner;
      el.classList.toggle('is-active', isAct);
      el.classList.toggle('is-blocked', isAct && blocked);
      if (isAct && turn) el.textContent = isSkewbTurn(turn) ? c.name : c.twistName;
    }
  }
}
