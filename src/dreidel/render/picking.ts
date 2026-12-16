/** Pointer position -> ray in the puzzle frame -> the face or corner turn under the pointer. */

import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { CORNERS, FACES, FACE_NORMAL, coneG } from '../geometry';
import type { PieceVisual } from './meshes';

export type ClickMode = 'face' | 'corner';

export interface Pick {
  readonly turn: string;
  readonly piece: number;
}

export class DreidelPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private groups: THREE.Object3D[] = [];

  constructor(private readonly stage: Stage) {}

  setVisuals(visuals: readonly PieceVisual[]): void {
    this.groups = visuals.map((v) => v.group);
  }

  /** The turn a click at this pointer position would make. */
  turnAt(clientX: number, clientY: number, mode: ClickMode): Pick | null {
    const r = this.stage.renderer.domElement.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0 || this.groups.length === 0) return null;
    this.ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    this.stage.root.updateMatrixWorld();
    const hit = this.raycaster.intersectObjects(this.groups, true).find((h) => typeof h.object.userData.pieceId === 'number');
    if (!hit) return null;
    const local = this.stage.root.worldToLocal(hit.point.clone());
    const p: [number, number, number] = [local.x, local.y, local.z];
    const piece = hit.object.userData.pieceId as number;
    if (mode === 'corner') return { turn: cornerAt(p), piece };
    return { turn: faceAt(p), piece };
  }
}

/** The face whose plane the point is nearest to. */
function faceAt(p: readonly [number, number, number]): string {
  let best = FACES[0];
  let bestV = -Infinity;
  for (const f of FACES) {
    const n = FACE_NORMAL[f];
    const v = n[0] * p[0] + n[1] * p[1] + n[2] * p[2];
    if (v > bestV) {
      bestV = v;
      best = f;
    }
  }
  return best;
}

/** The corner whose cone holds the point, else the nearest corner direction. */
function cornerAt(p: readonly [number, number, number]): string {
  let best = CORNERS[0];
  let bestG = Infinity;
  for (const c of CORNERS) {
    const g = coneG(c, p);
    if (g < bestG) {
      bestG = g;
      best = c;
    }
  }
  return best.turn;
}
