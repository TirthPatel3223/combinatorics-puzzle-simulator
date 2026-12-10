import * as THREE from 'three';
import { distance } from '../../puzzle/vec';
import { type AxisId, EDGE_ORDER, FACE_ORDER, type FaceId } from '../config';
import { EDGES, FACES } from '../geometry';
import { type QuantumState } from '../state';
import { PICK_LAYER, type QuantumPieceVisual, setHighlighted } from './meshes';

export interface PickResult {
  readonly axis: AxisId;
  readonly pieceId: number;
}

export class QuantumPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly pickMeshes: THREE.Mesh[];
  private readonly highlightedIds = new Set<number>();
  private flashTimer = 0;

  hoveredAxis: AxisId | null = null;
  hoveredBlocked = false;

  constructor(
    private readonly domElement: HTMLElement,
    private readonly camera: THREE.Camera,
    private readonly root: THREE.Group,
    private visuals: readonly QuantumPieceVisual[],
  ) {
    this.raycaster.layers.set(PICK_LAYER);
    this.pickMeshes = visuals.map((v) => v.pickMesh);
  }

  reset(visuals: readonly QuantumPieceVisual[]): void {
    this.clearHover();
    this.visuals = visuals;
    this.pickMeshes.length = 0;
    for (const v of visuals) this.pickMeshes.push(v.pickMesh);
  }

  private raycastHit(
    clientX: number,
    clientY: number,
    state?: QuantumState,
  ): { pieceId: number; axis: AxisId } | null {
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

    const invRoot = this.root.quaternion.clone().invert();
    const hitLocal = hit.point.clone().applyQuaternion(invRoot);
    const localPt: [number, number, number] = [hitLocal.x, hitLocal.y, hitLocal.z];

    const hitNormalWorld = hit.face.normal
      .clone()
      .transformDirection(hit.object.matrixWorld);
    const hitNormalRoot = hitNormalWorld.applyQuaternion(invRoot);

    let bestFace: FaceId = 'F';
    let bestFaceDot = -Infinity;
    for (const fid of FACE_ORDER) {
      const [nx, ny, nz] = FACES[fid].normal;
      const d = hitNormalRoot.x * nx + hitNormalRoot.y * ny + hitNormalRoot.z * nz;
      if (d > bestFaceDot) {
        bestFaceDot = d;
        bestFace = fid;
      }
    }

    // If pointer lands close to an unlocked edge handle (or the piece's nearest face is locked while an adjacent edge is unlocked), select that edge!
    let bestEdge = EDGE_ORDER[0];
    let bestEdgeDist = Infinity;
    for (const e of EDGE_ORDER) {
      const d = distance(localPt, EDGES[e].handle);
      if (d < bestEdgeDist) {
        bestEdgeDist = d;
        bestEdge = e;
      }
    }

    if (state) {
      let bestUnlockedEdge: AxisId | null = null;
      let bestUnlockedEdgeDist = Infinity;
      for (const e of EDGE_ORDER) {
        if (!state.canTurn(e)) continue;
        const d = distance(localPt, EDGES[e].handle);
        if (d < bestUnlockedEdgeDist) {
          bestUnlockedEdgeDist = d;
          bestUnlockedEdge = e;
        }
      }
      if (bestUnlockedEdge && bestUnlockedEdgeDist < 0.56) {
        if (!state.canTurn(bestFace) || bestUnlockedEdgeDist < 0.44) {
          return { pieceId, axis: bestUnlockedEdge };
        }
      }
      if (!state.canTurn(bestFace) && bestEdgeDist < 0.42) {
        return { pieceId, axis: bestEdge };
      }
    } else if (bestEdgeDist < 0.40) {
      return { pieceId, axis: bestEdge };
    }

    return { pieceId, axis: bestFace };
  }

  pick(clientX: number, clientY: number, state?: QuantumState): PickResult | null {
    return this.raycastHit(clientX, clientY, state);
  }

  hover(clientX: number, clientY: number, state: QuantumState): void {
    this.clearHover();
    const hit = this.raycastHit(clientX, clientY, state);
    if (!hit) return;
    this.highlightAxis(hit.axis, state);
  }

  highlightAxis(axis: AxisId | null, state: QuantumState): void {
    this.clearHover();
    if (!axis) return;
    const check = state.checkTurn(axis);
    this.hoveredAxis = axis;
    this.hoveredBlocked = !check.ok;
    const targets = check.ok ? check.moving : check.straddlers;
    for (const id of targets) {
      setHighlighted(this.visuals[id], true, !check.ok);
      this.highlightedIds.add(id);
    }
    this.domElement.style.cursor = check.ok ? 'pointer' : 'not-allowed';
  }

  flashBlocked(ids: readonly number[]): void {
    window.clearTimeout(this.flashTimer);
    for (const id of ids) {
      setHighlighted(this.visuals[id], true, true);
      this.highlightedIds.add(id);
    }
    this.flashTimer = window.setTimeout(() => {
      this.clearHover();
    }, 420);
  }

  clearHover(): void {
    for (const id of this.highlightedIds) {
      setHighlighted(this.visuals[id], false, false);
    }
    this.highlightedIds.clear();
    this.hoveredAxis = null;
    this.hoveredBlocked = false;
    this.domElement.style.cursor = '';
  }
}
