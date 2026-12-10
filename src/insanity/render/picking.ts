import * as THREE from 'three';
import { type AxisFaceId } from '../config';
import { AXIS_HANDLE_POINT, AXIS_NORMALS } from '../geometry';
import { type InsanityState } from '../state';
import { type InsanityPieceVisual, PICK_LAYER, setHighlighted } from './meshes';

export interface InsanityPickResult {
  readonly axis: AxisFaceId;
  readonly pieceId: number;
}

export class InsanityPicker {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly pickMeshes: THREE.Mesh[];
  private readonly highlightedIds = new Set<number>();

  hoveredAxis: AxisFaceId | null = null;
  hoveredBlocked = false;

  constructor(
    private readonly domElement: HTMLElement,
    private readonly camera: THREE.Camera,
    private readonly root: THREE.Group,
    private visuals: readonly InsanityPieceVisual[],
  ) {
    this.raycaster.layers.set(PICK_LAYER);
    this.pickMeshes = visuals.map((v) => v.pickMesh);
  }

  private raycastHit(clientX: number, clientY: number, state: InsanityState): InsanityPickResult | null {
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

    // Candidate axes whose cap currently contains the hit piece.
    const freeSet = new Set(state.freeAxes());
    const invRoot = this.root.quaternion.clone().invert();
    const hitLocal = this.root.worldToLocal(hit.point.clone());
    const hitNormalLocal = hit.face.normal
      .clone()
      .transformDirection(hit.object.matrixWorld)
      .applyQuaternion(invRoot)
      .normalize();

    let bestAxis: AxisFaceId | null = null;
    let bestScore = -Infinity;

    for (const ax of (['L', 'U', 'F', 'B', 'D', 'R'] as const)) {
      const part = state.partition(ax);
      if (!part.moving.includes(pieceId)) continue;
      const n = AXIS_NORMALS[ax];
      const h = AXIS_HANDLE_POINT[ax];
      const dist = Math.hypot(hitLocal.x - h[0], hitLocal.y - h[1], hitLocal.z - h[2]);
      const normalAlign = hitNormalLocal.x * n[0] + hitNormalLocal.y * n[1] + hitNormalLocal.z * n[2];
      // Prefer unlocked caps slightly when clicking shared pieces, weighted by surface normal & proximity
      const score = (freeSet.has(ax) ? 0.35 : 0) + normalAlign * 0.65 - dist * 0.45;
      if (score > bestScore) {
        bestScore = score;
        bestAxis = ax;
      }
    }

    if (!bestAxis) return null;
    return { axis: bestAxis, pieceId };
  }

  pick(clientX: number, clientY: number, state: InsanityState): InsanityPickResult | null {
    return this.raycastHit(clientX, clientY, state);
  }

  hover(clientX: number, clientY: number, state: InsanityState): void {
    this.clearHover();
    const hit = this.raycastHit(clientX, clientY, state);
    if (!hit) return;

    const part = state.partition(hit.axis);
    const blocked = part.straddlers.length > 0;
    this.hoveredAxis = hit.axis;
    this.hoveredBlocked = blocked;
    const targets = blocked ? part.straddlers : part.moving;
    for (const id of targets) {
      setHighlighted(this.visuals[id], true, blocked);
      this.highlightedIds.add(id);
    }
    this.domElement.style.cursor = blocked ? 'not-allowed' : 'pointer';
  }

  highlightAxis(axis: AxisFaceId | null, state: InsanityState): void {
    this.clearHover();
    if (!axis) return;
    const part = state.partition(axis);
    const blocked = part.straddlers.length > 0;
    this.hoveredAxis = axis;
    this.hoveredBlocked = blocked;
    const targets = blocked ? part.straddlers : part.moving;
    for (const id of targets) {
      setHighlighted(this.visuals[id], true, blocked);
      this.highlightedIds.add(id);
    }
  }

  clearHover(): void {
    for (const id of this.highlightedIds) setHighlighted(this.visuals[id], false, false);
    this.highlightedIds.clear();
    this.hoveredAxis = null;
    this.hoveredBlocked = false;
    this.domElement.style.cursor = '';
  }
}
