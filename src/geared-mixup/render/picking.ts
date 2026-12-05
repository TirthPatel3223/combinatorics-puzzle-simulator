import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { FACES, FACE_NORMAL, type Face } from '../geometry';
import { type MixupVisual, PICK_LAYER } from './meshes';

export interface PickHandlers {
  onHover(face: Face | null, x: number, y: number): void;
  onTurn(face: Face, alt: boolean): void;
}

export class GearedMixupPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly targets: THREE.Object3D[];
  private hovered: Face | null = null;

  constructor(
    private readonly stage: Stage,
    visuals: readonly MixupVisual[],
    private readonly handlers: PickHandlers,
  ) {
    this.raycaster.layers.set(PICK_LAYER);
    this.targets = visuals.map((v) => v.group);
    const el = stage.renderer.domElement;
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerleave', () => this.clearHover());
  }

  invalidate(): void {
    this.hovered = null;
  }

  clearHover(): void {
    if (this.hovered !== null) {
      this.hovered = null;
      this.handlers.onHover(null, 0, 0);
    }
  }

  tap(x: number, y: number, alt: boolean): void {
    const f = this.hitFace(x, y);
    if (f) this.handlers.onTurn(f, alt);
  }

  private readonly onMove = (e: PointerEvent): void => {
    if (e.buttons !== 0) return;
    const f = this.hitFace(e.clientX, e.clientY);
    if (f !== this.hovered || f !== null) {
      this.hovered = f;
      this.handlers.onHover(f, e.clientX, e.clientY);
    }
  };

  private hitFace(x: number, y: number): Face | null {
    const rect = this.stage.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    const hits = this.raycaster.intersectObjects(this.targets, true);
    if (!hits.length) return null;
    const p = this.stage.root.worldToLocal(hits[0].point.clone());
    let best: Face = 'F';
    let bestScore = -Infinity;
    for (const f of FACES) {
      const n = FACE_NORMAL[f];
      const d = p.x * n[0] + p.y * n[1] + p.z * n[2];
      if (d > bestScore) {
        bestScore = d;
        best = f;
      }
    }
    return best;
  }
}
