/** Names that float over the turning parts, and what lies under the pointer. */
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { Vec3 } from '../../puzzle/vec';
import type { Stage } from '../../render/scene';
import { GEOMETRY } from '../config';
import { GRIPS, gripAt } from '../state';
import { STAGE_RADIUS } from './meshes';

const LABEL_RADIUS = 1.07 * STAGE_RADIUS;
/** The two poles, the bands beside the front seam's right-hand neighbour, and the middle of each half on the equator. */
function labelAt(grip: number): Vec3 {
  const { layer, axis } = GRIPS[grip];
  if (layer !== 1 && layer !== 2) return axis;
  const [lat, az] = [(((layer === 1 ? 1 : -1) * GEOMETRY.capLatitude) / 1.6) * (Math.PI / 180), Math.PI / 8];
  return [Math.cos(lat) * Math.sin(az), Math.sin(lat), Math.cos(lat) * Math.cos(az)];
}

export class Labels {
  private readonly items: { readonly el: HTMLElement; readonly obj: CSS2DObject; readonly dir: THREE.Vector3 }[];
  private readonly tmp = new THREE.Vector3();
  private all = false;
  private active: number | null = null;

  constructor(private readonly root: THREE.Group) {
    this.items = GRIPS.map(({ name }, grip) => {
      const el = document.createElement('div');
      el.className = 'part-label';
      el.textContent = name;
      const dir = new THREE.Vector3(...labelAt(grip));
      const obj = new CSS2DObject(el);
      obj.position.copy(dir).multiplyScalar(LABEL_RADIUS);
      obj.visible = false;
      root.add(obj);
      return { el, obj, dir };
    });
  }

  /** Names on the far side stay hidden. */
  update(): void {
    this.items.forEach(({ obj, dir }, grip) => {
      const facing = this.tmp.copy(dir).applyQuaternion(this.root.quaternion).z;
      obj.visible = facing > -0.05 && (this.all || grip === this.active);
    });
  }
  setVisible(on: boolean): void {
    this.all = on;
  }
  setActive(grip: number | null): void {
    if (grip === this.active) return;
    this.active = grip;
    this.items.forEach(({ el }, i) => el.classList.toggle('is-active', i === grip));
  }
}

export class Picker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly ball = new THREE.Sphere(new THREE.Vector3(), STAGE_RADIUS);
  private readonly hit = new THREE.Vector3();

  constructor(private readonly stage: Stage) {}

  /** The ball stays a ball while it turns, so there is no need to look for pieces. */
  gripUnder(clientX: number, clientY: number): number | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    if (!this.raycaster.ray.intersectSphere(this.ball, this.hit)) return null;
    this.stage.root.updateMatrixWorld();
    const p = this.stage.root.worldToLocal(this.hit);
    return gripAt([p.x, p.y, p.z], GEOMETRY.capLatitude);
  }
}
