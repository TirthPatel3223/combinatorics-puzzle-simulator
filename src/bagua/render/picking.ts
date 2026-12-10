import * as THREE from 'three';
import { FACE_ORDER, type FaceId } from '../config';
import { FACES } from '../geometry';
import { type BaguaState } from '../state';
import { type BaguaPieceVisual, PICK_LAYER, setHighlighted } from './meshes';

export interface PickResult {
  readonly face: FaceId;
  readonly pieceId: number;
}

export class BaguaPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly pickMeshes: THREE.Mesh[];
  private readonly highlightedIds = new Set<number>();

  hoveredFace: FaceId | null = null;
  hoveredBlocked = false;

  constructor(
    private readonly domElement: HTMLElement,
    private readonly camera: THREE.Camera,
    private readonly root: THREE.Group,
    private visuals: readonly BaguaPieceVisual[],
  ) {
    this.raycaster.layers.set(PICK_LAYER);
    this.pickMeshes = visuals.map((v) => v.pickMesh);
  }

  reset(visuals: readonly BaguaPieceVisual[]): void {
    this.clearHover();
    this.visuals = visuals;
    this.pickMeshes.length = 0;
    for (const v of visuals) this.pickMeshes.push(v.pickMesh);
  }

  private raycastHit(clientX: number, clientY: number): { pieceId: number; face: FaceId } | null {
    const rect = this.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickMeshes, false);
    if (hits.length === 0) return null;

    const hit = hits[0];
    const pieceId = hit.object.userData.pieceId as number | undefined;
    if (pieceId === undefined || !hit.face) return null;

    // Convert hit normal from piece local space -> root puzzle space (divide out root rotation).
    const hitNormalWorld = hit.face.normal
      .clone()
      .transformDirection(hit.object.matrixWorld);
    const invRoot = this.root.quaternion.clone().invert();
    const hitNormalRoot = hitNormalWorld.applyQuaternion(invRoot);

    let bestFace: FaceId = 'F';
    let bestDot = -Infinity;
    for (const fid of FACE_ORDER) {
      const [nx, ny, nz] = FACES[fid].normal;
      const d = hitNormalRoot.x * nx + hitNormalRoot.y * ny + hitNormalRoot.z * nz;
      if (d > bestDot) {
        bestDot = d;
        bestFace = fid;
      }
    }
    return { pieceId, face: bestFace };
  }

  pick(clientX: number, clientY: number): PickResult | null {
    return this.raycastHit(clientX, clientY);
  }

  hover(clientX: number, clientY: number, state: BaguaState, stepCount: number): void {
    this.clearHover();
    const hit = this.raycastHit(clientX, clientY);
    if (!hit) return;

    const check = state.checkTurn(hit.face, stepCount);
    this.hoveredFace = hit.face;
    this.hoveredBlocked = !check.ok;
    const targets = check.ok ? check.moving : check.straddlers;
    for (const id of targets) {
      setHighlighted(this.visuals[id], true, !check.ok);
      this.highlightedIds.add(id);
    }
    this.domElement.style.cursor = check.ok ? 'pointer' : 'not-allowed';
  }

  clearHover(): void {
    for (const id of this.highlightedIds) {
      setHighlighted(this.visuals[id], false, false);
    }
    this.highlightedIds.clear();
    this.hoveredFace = null;
    this.hoveredBlocked = false;
    this.domElement.style.cursor = '';
  }
}
