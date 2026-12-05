/**
 * Raycast picker for Gear Shift.
 *
 * Determines which of the 6 cube faces (`U, D, F, B, L, R`) the user pointed at by inspecting
 * the world-space surface normal (or outer hit coordinate) on any of the 8 corner gears.
 */

import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import type { Face } from '../geometry';
import type { CornerVisual } from './meshes';

export interface GearShiftPickHandlers {
  onHover(face: Face | null, x: number, y: number): void;
  onTurn(face: Face, ccw: boolean): void;
}

function dominantFace(v: THREE.Vector3): Face {
  const ax = Math.abs(v.x);
  const ay = Math.abs(v.y);
  const az = Math.abs(v.z);
  if (ay >= ax && ay >= az) return v.y >= 0 ? 'U' : 'D';
  if (az >= ax && az >= ay) return v.z >= 0 ? 'F' : 'B';
  return v.x >= 0 ? 'R' : 'L';
}

export class GearShiftPicker {
  private readonly stage: Stage;
  private readonly targets: THREE.Object3D[];
  private readonly handlers: GearShiftPickHandlers;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly tmpNormal = new THREE.Vector3();
  private readonly normalMat = new THREE.Matrix3();
  private readonly invRoot = new THREE.Matrix4();
  private lastHover: Face | null = null;

  constructor(stage: Stage, visuals: readonly CornerVisual[], handlers: GearShiftPickHandlers) {
    this.stage = stage;
    this.targets = visuals.map((v) => v.pickMesh);
    this.handlers = handlers;
    this.raycaster.layers.set(1);

    const el = stage.renderer.domElement;
    el.addEventListener('pointermove', (e) => {
      if (e.buttons !== 0) return;
      const face = this.pickFace(e.clientX, e.clientY);
      if (face !== this.lastHover) {
        this.lastHover = face;
        this.handlers.onHover(face, e.clientX, e.clientY);
      } else if (face) {
        this.handlers.onHover(face, e.clientX, e.clientY);
      }
    });
    el.addEventListener('pointerleave', () => this.clearHover());
  }

  clearHover(): void {
    if (this.lastHover !== null) {
      this.lastHover = null;
      this.handlers.onHover(null, 0, 0);
    }
  }

  tap(clientX: number, clientY: number, alt: boolean): void {
    const face = this.pickFace(clientX, clientY);
    if (face) this.handlers.onTurn(face, alt);
  }

  private pickFace(clientX: number, clientY: number): Face | null {
    const rect = this.stage.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    const hits = this.raycaster.intersectObjects(this.targets, false);
    const hit = hits[0];
    if (!hit) return null;

    // Convert hit normal into stage.root local space to identify the clicked cube face
    this.stage.root.updateMatrixWorld(true);
    this.invRoot.copy(this.stage.root.matrixWorld).invert();
    if (hit.face) {
      this.normalMat.getNormalMatrix(hit.object.matrixWorld);
      this.tmpNormal.copy(hit.face.normal).applyMatrix3(this.normalMat).normalize();
      this.tmpNormal.transformDirection(this.invRoot);
      const maxAxis = Math.max(Math.abs(this.tmpNormal.x), Math.abs(this.tmpNormal.y), Math.abs(this.tmpNormal.z));
      if (maxAxis > 0.72) return dominantFace(this.tmpNormal);
    }
    const localPt = hit.point.clone().applyMatrix4(this.invRoot);
    return dominantFace(localPt);
  }
}
