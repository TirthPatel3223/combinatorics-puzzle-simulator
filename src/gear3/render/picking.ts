import * as THREE from 'three';
import type { Stage } from '../../render/scene';
import { FACES, FACE_NORMAL, type Face } from '../geometry';
import type { Gear3State } from '../state';
import { type Gear3Visual, PICK_LAYER } from './meshes';

export interface Gear3PickHandlers {
  onHover(face: Face | null, clientX: number, clientY: number): void;
  onTurn(face: Face, alternate: boolean): void;
}

/**
 * Click-to-turn raycaster for the Unified 3×3×3 Gear Family.
 * Picks against the sharp picking layer (`PICK_LAYER`) and determines the clicked turning face
 * from the hit point's dominant coordinate in puzzle space (with outward normal tie-break).
 */
export class Gear3Picker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private targets: THREE.Object3D[] = [];
  private hovered: Face | null = null;

  constructor(
    private readonly stage: Stage,
    visuals: readonly Gear3Visual[],
    private readonly getState: () => Gear3State,
    private readonly handlers: Gear3PickHandlers,
  ) {
    this.raycaster.layers.set(PICK_LAYER);
    this.setVisuals(visuals);
    const el = stage.renderer.domElement;
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerleave', () => this.clearHover());
  }

  setVisuals(visuals: readonly Gear3Visual[]): void {
    this.targets = [];
    for (const v of visuals) {
      this.targets.push(v.baseGroup);
      if (v.cogGroup) this.targets.push(v.cogGroup);
    }
    this.clearHover();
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

  tap(clientX: number, clientY: number, alternate: boolean): void {
    const face = this.hitFace(clientX, clientY);
    if (face) this.handlers.onTurn(face, alternate);
  }

  private readonly onMove = (e: PointerEvent): void => {
    if (e.buttons !== 0) return;
    const face = this.hitFace(e.clientX, e.clientY);
    if (face !== this.hovered || face !== null) {
      this.hovered = face;
      this.handlers.onHover(face, e.clientX, e.clientY);
    }
  };

  private hitFace(clientX: number, clientY: number): Face | null {
    const rect = this.stage.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.ndc, this.stage.camera);
    const hits = this.raycaster.intersectObjects(this.targets, true);
    if (hits.length === 0) return null;

    const hit = hits[0];
    // Transform hit point into puzzle root's local frame (where X=R, Y=U, Z=F).
    const localPt = this.stage.root.worldToLocal(hit.point.clone());
    // Also inspect the piece's own dominant position so clicking a centre always picks its face!
    const pid = hit.object.userData.pieceId as number | undefined;
    const st = this.getState();
    if (pid !== undefined && st.model.pieces[pid]?.kind === 'centre') {
      const p = st.piecePos(pid);
      let best: Face = 'F';
      let bestDot = -Infinity;
      for (const f of FACES) {
        const n = FACE_NORMAL[f];
        const d = p[0] * n[0] + p[1] * n[1] + p[2] * n[2];
        if (d > bestDot) {
          bestDot = d;
          best = f;
        }
      }
      return best;
    }

    // For corners & edges, prefer surface normal when clearly aligned with a face (> 0.72),
    // which prevents mispicking recessed H-saddles or angled bevel cog teeth; else fall back to position.
    if (hit.face) {
      const worldN = hit.face.normal
        .clone()
        .transformDirection(hit.object.matrixWorld)
        .applyQuaternion(this.stage.root.getWorldQuaternion(new THREE.Quaternion()).invert());
      let bestN: Face = 'F';
      let bestNDot = -Infinity;
      for (const f of FACES) {
        const n = FACE_NORMAL[f];
        const d = worldN.x * n[0] + worldN.y * n[1] + worldN.z * n[2];
        if (d > bestNDot) {
          bestNDot = d;
          bestN = f;
        }
      }
      if (bestNDot > 0.72) return bestN;
    }

    let best: Face = 'F';
    let bestScore = -Infinity;
    for (const f of FACES) {
      const n = FACE_NORMAL[f];
      const d = localPt.x * n[0] + localPt.y * n[1] + localPt.z * n[2];
      if (d > bestScore) {
        bestScore = d;
        best = f;
      }
    }
    return best;
  }
}
